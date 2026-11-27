/**
 * SERVICE LAYER — Applications.
 * Business rules for clearance applications: students see and submit only
 * their own (studentId always comes from their profile), one application per
 * student per term, and the clinic review rules (locked once a clearance
 * exists, no approval without documents, remarks for NeedsRevision/Rejected,
 * server-set reviewer and review time). Talks to the database through
 * TypeORM repositories; receives the authenticated user as a parameter.
 */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere, Repository } from 'typeorm';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import { ApplicationStatus } from '../common/enums/application-status.enum.js';
import { Role } from '../common/enums/role.enum.js';
import {
  paginate,
  PaginatedResult,
  toSkipTake,
} from '../common/utils/pagination.util.js';
import { MedicalClearance } from '../medical-clearances/entities/medical-clearance.entity.js';
import { MedicalDocument } from '../medical-documents/entities/medical-document.entity.js';
import { Student } from '../students/entities/student.entity.js';
import { StudentsService } from '../students/students.service.js';
import {
  ApplicationDetailResponse,
  ApplicationResponse,
  toApplicationDetailResponse,
  toApplicationResponse,
} from './dto/application-response.dto.js';
import { CreateApplicationDto } from './dto/create-application.dto.js';
import { ListApplicationsQueryDto } from './dto/list-applications-query.dto.js';
import {
  REMARKS_REQUIRED_STATUSES,
  ReviewApplicationDto,
} from './dto/review-application.dto.js';
import { Application } from './entities/application.entity.js';

const STATUS_VALUES = Object.values(ApplicationStatus) as string[];

@Injectable()
export class ApplicationsService {
  constructor(
    @InjectRepository(Application)
    private readonly applicationsRepository: Repository<Application>,
    private readonly studentsService: StudentsService,
    private readonly dataSource: DataSource,
  ) {}

  /** Endpoint 11 — Students: own only. ClinicStaff: all. Newest first. */
  async findAll(
    query: ListApplicationsQueryDto,
    currentUser: AuthenticatedUser,
  ): Promise<PaginatedResult<ApplicationResponse>> {
    if (query.status !== undefined && !STATUS_VALUES.includes(query.status)) {
      throw new BadRequestException({
        message: 'Invalid application status.',
        errors: [`status must be one of: ${STATUS_VALUES.join(', ')}.`],
      });
    }

    const where: FindOptionsWhere<Application> = {};
    if (query.status !== undefined) {
      where.status = query.status as ApplicationStatus;
    }

    if (currentUser.role === Role.Student) {
      const student = await this.getOwnStudentProfile(currentUser);
      if (
        query.studentId !== undefined &&
        query.studentId !== student.studentId
      ) {
        throw new ForbiddenException({
          message: 'Access denied.',
          errors: ['You can only view your own applications.'],
        });
      }
      where.studentId = student.studentId;
    } else if (query.studentId !== undefined) {
      where.studentId = query.studentId;
    }

    const [applications, total] =
      await this.applicationsRepository.findAndCount({
        where,
        order: { submittedAt: 'DESC', applicationId: 'DESC' },
        ...toSkipTake(query),
      });
    return paginate(applications.map(toApplicationResponse), total, query);
  }

  /** Endpoint 12 — submit for the logged-in student's own profile. */
  async create(
    dto: CreateApplicationDto,
    currentUser: AuthenticatedUser,
  ): Promise<ApplicationResponse> {
    const student = await this.getOwnStudentProfile(currentUser);

    const duplicate = await this.applicationsRepository.exists({
      where: {
        studentId: student.studentId,
        academicYear: dto.academicYear,
        semester: dto.semester,
      },
    });
    if (duplicate) {
      throw new ConflictException({
        message: 'Application already exists.',
        errors: [
          `You already have an application for the ${dto.semester} semester of academic year ${dto.academicYear}.`,
        ],
      });
    }

    const saved = await this.applicationsRepository.save(
      this.applicationsRepository.create({
        studentId: student.studentId,
        academicYear: dto.academicYear,
        semester: dto.semester,
      }),
    );
    // Re-read so DB defaults (Status, SubmittedAt) are returned exactly.
    return toApplicationResponse(await this.getOrFail(saved.applicationId));
  }

  /** Endpoint 13 — application + documents + clearance flag. */
  async findOne(
    applicationId: number,
    currentUser: AuthenticatedUser,
  ): Promise<ApplicationDetailResponse> {
    await this.getAccessibleApplication(applicationId, currentUser);
    return this.getDetail(applicationId);
  }

  /** Endpoint 14 — clinic review. */
  async review(
    applicationId: number,
    dto: ReviewApplicationDto,
    currentUser: AuthenticatedUser,
  ): Promise<ApplicationDetailResponse> {
    if (dto.status === undefined && dto.reviewRemarks === undefined) {
      throw new BadRequestException({
        message: 'Validation failed.',
        errors: ['Provide at least one of: status, reviewRemarks.'],
      });
    }

    await this.getOrFail(applicationId);

    // Lock the application row: clearance issuing locks the same row, so a
    // review and an issue can never interleave.
    await this.dataSource.transaction(async (manager) => {
      const application = await manager
        .getRepository(Application)
        .findOneOrFail({
          where: { applicationId },
          lock: { mode: 'pessimistic_write' },
        });

      if (
        await manager
          .getRepository(MedicalClearance)
          .exists({ where: { applicationId } })
      ) {
        throw new ConflictException({
          message: 'Application review is locked.',
          errors: [
            'A medical clearance has already been issued for this application.',
          ],
        });
      }

      // Validate the resulting state: remarks may come from this request or
      // already be stored. An empty string / null clears the remarks.
      const newStatus = dto.status ?? application.status;
      const newRemarks =
        dto.reviewRemarks !== undefined
          ? dto.reviewRemarks || null
          : application.reviewRemarks;

      if (REMARKS_REQUIRED_STATUSES.includes(newStatus) && !newRemarks) {
        throw new BadRequestException({
          message: 'Validation failed.',
          errors: [
            'reviewRemarks is required when status is NeedsRevision or Rejected',
          ],
        });
      }

      if (
        newStatus === ApplicationStatus.Approved &&
        !(await manager
          .getRepository(MedicalDocument)
          .exists({ where: { applicationId } }))
      ) {
        throw new ConflictException({
          message: 'Application cannot be approved.',
          errors: ['The application has no uploaded documents.'],
        });
      }

      await manager.getRepository(Application).update(
        { applicationId },
        {
          status: newStatus,
          reviewRemarks: newRemarks,
          reviewedBy: currentUser.userId,
          reviewedAt: new Date(),
        },
      );
    });
    return this.getDetail(applicationId);
  }

  /**
   * Loads an application the current user may access: 404 if it does not
   * exist, 403 if a Student does not own it. Used by MedicalDocumentsService.
   */
  async getAccessibleApplication(
    applicationId: number,
    currentUser: AuthenticatedUser,
  ): Promise<Application> {
    const application = await this.getOrFail(applicationId);
    if (currentUser.role === Role.Student) {
      const student = await this.studentsService.findByUserId(
        currentUser.userId,
      );
      if (!student || student.studentId !== application.studentId) {
        throw new ForbiddenException({
          message: 'Access denied.',
          errors: ['You can only access your own applications.'],
        });
      }
    }
    return application;
  }

  private async getOwnStudentProfile(
    currentUser: AuthenticatedUser,
  ): Promise<Student> {
    const student = await this.studentsService.findByUserId(currentUser.userId);
    if (!student) {
      throw new ForbiddenException({
        message: 'No student profile is linked to this account.',
        errors: ['Ask an administrator to create your student profile.'],
      });
    }
    return student;
  }

  private async getOrFail(applicationId: number): Promise<Application> {
    const application = await this.applicationsRepository.findOne({
      where: { applicationId },
    });
    if (!application) {
      throw new NotFoundException({
        message: 'Application not found.',
        errors: [`No application exists with ID ${applicationId}.`],
      });
    }
    return application;
  }

  private async getDetail(
    applicationId: number,
  ): Promise<ApplicationDetailResponse> {
    const application = await this.applicationsRepository.findOne({
      where: { applicationId },
      relations: { medicalDocuments: { documentType: true }, clearance: true },
    });
    if (!application) {
      throw new NotFoundException({
        message: 'Application not found.',
        errors: [`No application exists with ID ${applicationId}.`],
      });
    }
    return toApplicationDetailResponse(application);
  }
}
