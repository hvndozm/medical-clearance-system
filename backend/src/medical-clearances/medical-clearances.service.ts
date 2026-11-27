/**
 * SERVICE LAYER — Medical clearances.
 * Business rules for issuing: only for an Approved
 * application without a clearance; the clearance number, the PDF and the row
 * are created in ONE transaction (the PDF is deleted if it fails); the email
 * is sent only after commit and can never fail the request. Also owner-only
 * reads for students. Talks to the database through TypeORM repositories /
 * QueryBuilder (named parameters only).
 */
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createReadStream, type ReadStream } from 'node:fs';
import {
  DataSource,
  EntityManager,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { Application } from '../applications/entities/application.entity.js';
import { CertificateService } from '../certificates/certificate.service.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import { ApplicationStatus } from '../common/enums/application-status.enum.js';
import { Role } from '../common/enums/role.enum.js';
import {
  paginate,
  PaginatedResult,
  toSkipTake,
} from '../common/utils/pagination.util.js';
import { MailService } from '../mail/mail.service.js';
import { StudentsService } from '../students/students.service.js';
import {
  ClearanceResponse,
  IssuedClearanceResponse,
  toClearanceResponse,
  toIssuedClearanceResponse,
} from './dto/clearance-response.dto.js';
import { IssueClearanceDto } from './dto/issue-clearance.dto.js';
import { ListClearancesQueryDto } from './dto/list-clearances-query.dto.js';
import { MedicalClearance } from './entities/medical-clearance.entity.js';

export interface CertificateDownload {
  stream: ReadStream;
  fileName: string;
  size: number;
}

@Injectable()
export class MedicalClearancesService {
  constructor(
    @InjectRepository(MedicalClearance)
    private readonly clearancesRepository: Repository<MedicalClearance>,
    @InjectRepository(Application)
    private readonly applicationsRepository: Repository<Application>,
    private readonly studentsService: StudentsService,
    private readonly certificateService: CertificateService,
    private readonly mailService: MailService,
    private readonly dataSource: DataSource,
  ) {}

  /** Endpoint 19 — issue a clearance, generate the PDF, then email. */
  async issue(
    dto: IssueClearanceDto,
    currentUser: AuthenticatedUser,
  ): Promise<IssuedClearanceResponse> {
    const application = await this.applicationsRepository.findOne({
      where: { applicationId: dto.applicationId },
      relations: { student: { user: true } },
    });
    if (!application) {
      throw new NotFoundException({
        message: 'Application not found.',
        errors: [`No application exists with ID ${dto.applicationId}.`],
      });
    }
    const student = application.student;
    const studentUser = student?.user;
    if (!student || !studentUser) {
      throw new Error(
        `Application ${application.applicationId} has no student.`,
      );
    }

    // DATETIME has no fractions: drop milliseconds so the response, the PDF
    // and the stored value are identical.
    const issuedAt = new Date(Math.floor(Date.now() / 1000) * 1000);
    let certificateFile: string | null = null;

    try {
      const saved = await this.dataSource.transaction(async (manager) => {
        await this.assertCanIssue(manager, application.applicationId);
        const clearanceNumber = await this.nextClearanceNumber(
          manager,
          issuedAt.getFullYear(),
        );

        certificateFile = await this.certificateService.generate({
          clearanceNumber,
          studentName: `${studentUser.firstName} ${studentUser.lastName}`,
          studentNumber: student.studentNumber,
          program: student.program,
          yearLevel: student.yearLevel,
          academicYear: application.academicYear,
          semester: application.semester,
          issuedAt,
          issuedByName: `${currentUser.firstName} ${currentUser.lastName}`,
        });

        const repo = manager.getRepository(MedicalClearance);
        return repo.save(
          repo.create({
            applicationId: application.applicationId,
            clearanceNumber,
            issuedBy: currentUser.userId,
            issuedAt,
            certificatePath: certificateFile,
          }),
        );
      });

      // After commit: fire-and-forget. MailService never throws.
      void this.mailService.sendClearanceIssued(
        {
          email: studentUser.email,
          firstName: studentUser.firstName,
          lastName: studentUser.lastName,
        },
        {
          clearanceNumber: saved.clearanceNumber,
          academicYear: application.academicYear,
          semester: application.semester,
          issuedAt,
        },
      );

      return toIssuedClearanceResponse(saved);
    } catch (error) {
      if (certificateFile) {
        await this.certificateService.delete(certificateFile);
      }
      throw error;
    }
  }

  /** Endpoint C1 — Students: own only. ClinicStaff/Administrator: all. */
  async findAll(
    query: ListClearancesQueryDto,
    currentUser: AuthenticatedUser,
  ): Promise<PaginatedResult<ClearanceResponse>> {
    const qb = this.baseQuery();

    let studentId = query.studentId;
    if (currentUser.role === Role.Student) {
      const own = await this.studentsService.findByUserId(currentUser.userId);
      if (!own) {
        throw new ForbiddenException({
          message: 'No student profile is linked to this account.',
          errors: ['Ask an administrator to create your student profile.'],
        });
      }
      if (studentId !== undefined && studentId !== own.studentId) {
        throw new ForbiddenException({
          message: 'Access denied.',
          errors: ['You can only view your own clearances.'],
        });
      }
      studentId = own.studentId;
    }

    if (studentId !== undefined) {
      qb.andWhere('application.studentId = :studentId', { studentId });
    }
    if (query.academicYear !== undefined) {
      qb.andWhere('application.academicYear = :academicYear', {
        academicYear: query.academicYear,
      });
    }

    const { skip, take } = toSkipTake(query);
    const [clearances, total] = await qb
      .orderBy('clearance.issuedAt', 'DESC')
      .addOrderBy('clearance.clearanceId', 'DESC')
      .skip(skip)
      .take(take)
      .getManyAndCount();
    return paginate(clearances.map(toClearanceResponse), total, query);
  }

  /** Endpoint 20 — one clearance (owner, ClinicStaff, Administrator). */
  async findOne(
    clearanceId: number,
    currentUser: AuthenticatedUser,
  ): Promise<ClearanceResponse> {
    return toClearanceResponse(
      await this.getAccessibleClearance(clearanceId, currentUser),
    );
  }

  /** Endpoint 21 — open the PDF certificate for download. */
  async getCertificate(
    clearanceId: number,
    currentUser: AuthenticatedUser,
  ): Promise<CertificateDownload> {
    const clearance = await this.getAccessibleClearance(
      clearanceId,
      currentUser,
    );
    const file = await this.certificateService.getExistingPath(
      clearance.certificatePath,
    );
    if (!file) {
      throw new NotFoundException({
        message: 'Certificate not found.',
        errors: [
          `The certificate file for clearance ${clearanceId} is missing.`,
        ],
      });
    }
    return {
      stream: createReadStream(file.fullPath),
      fileName: `${clearance.clearanceNumber}.pdf`,
      size: file.size,
    };
  }

  /** Locks the application row and re-checks: Approved, no clearance yet. */
  private async assertCanIssue(
    manager: EntityManager,
    applicationId: number,
  ): Promise<void> {
    const application = await manager.getRepository(Application).findOneOrFail({
      where: { applicationId },
      lock: { mode: 'pessimistic_write' },
    });
    const hasClearance = await manager
      .getRepository(MedicalClearance)
      .exists({ where: { applicationId } });

    if (application.status !== ApplicationStatus.Approved || hasClearance) {
      throw new ConflictException({
        message: 'Clearance cannot be issued.',
        errors: [
          'The application must be Approved and must not already have a clearance.',
        ],
      });
    }
  }

  /**
   * Next "MC-<year>-<5 digits>" number. The FOR UPDATE read locks the
   * matching index range, so two staff issuing at once cannot get the same
   * number (the UNIQUE key is the final safety net).
   */
  private async nextClearanceNumber(
    manager: EntityManager,
    year: number,
  ): Promise<string> {
    const prefix = `MC-${year}-`;
    const last = await manager
      .getRepository(MedicalClearance)
      .createQueryBuilder('clearance')
      .select(['clearance.clearanceId', 'clearance.clearanceNumber'])
      .where('clearance.clearanceNumber LIKE :pattern', {
        pattern: `${prefix}%`,
      })
      .orderBy('clearance.clearanceNumber', 'DESC')
      .setLock('pessimistic_write')
      .getOne();

    const lastSequence = last
      ? Number.parseInt(last.clearanceNumber.slice(prefix.length), 10)
      : 0;
    const next = lastSequence + 1;
    if (!Number.isInteger(next) || next > 99999) {
      throw new Error(`Clearance number sequence exhausted for ${year}.`);
    }
    return `${prefix}${String(next).padStart(5, '0')}`;
  }

  private baseQuery(): SelectQueryBuilder<MedicalClearance> {
    return this.clearancesRepository
      .createQueryBuilder('clearance')
      .innerJoinAndSelect('clearance.application', 'application')
      .innerJoin('application.student', 'student')
      .addSelect(['student.studentId', 'student.studentNumber'])
      .innerJoin('student.user', 'studentUser')
      .addSelect([
        'studentUser.userId',
        'studentUser.firstName',
        'studentUser.lastName',
      ])
      .innerJoin('clearance.issuer', 'issuer')
      .addSelect(['issuer.userId', 'issuer.firstName', 'issuer.lastName']);
  }

  /** 404 if missing; 403 if a Student does not own it. */
  private async getAccessibleClearance(
    clearanceId: number,
    currentUser: AuthenticatedUser,
  ): Promise<MedicalClearance> {
    const clearance = await this.baseQuery()
      .where('clearance.clearanceId = :clearanceId', { clearanceId })
      .getOne();
    if (!clearance) {
      throw new NotFoundException({
        message: 'Clearance not found.',
        errors: [`No clearance exists with ID ${clearanceId}.`],
      });
    }
    if (currentUser.role === Role.Student) {
      const own = await this.studentsService.findByUserId(currentUser.userId);
      if (!own || own.studentId !== clearance.application?.studentId) {
        throw new ForbiddenException({
          message: 'Access denied.',
          errors: ['You can only access your own clearances.'],
        });
      }
    }
    return clearance;
  }
}
