/**
 * SERVICE LAYER — Students.
 * Business rules for student profiles: owner-only access for students,
 * "user must exist and be a Student" on create, "no applications" on delete.
 * Talks to the Students, Users and Applications tables through TypeORM
 * repositories / QueryBuilder (named parameters only). Receives the
 * authenticated user as a parameter; never reads the HTTP request.
 */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Application } from '../applications/entities/application.entity.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import { Role } from '../common/enums/role.enum.js';
import {
  paginate,
  PaginatedResult,
  toSkipTake,
} from '../common/utils/pagination.util.js';
import { User } from '../users/entities/user.entity.js';
import { CreateStudentDto } from './dto/create-student.dto.js';
import { ListStudentsQueryDto } from './dto/list-students-query.dto.js';
import {
  StudentDetailResponse,
  toStudentDetailResponse,
} from './dto/student-response.dto.js';
import { UpdateStudentDto } from './dto/update-student.dto.js';
import { Student } from './entities/student.entity.js';

@Injectable()
export class StudentsService {
  constructor(
    @InjectRepository(Student)
    private readonly studentsRepository: Repository<Student>,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(Application)
    private readonly applicationsRepository: Repository<Application>,
  ) {}

  /** Endpoint 2 — filter / sort / paginate (QueryBuilder, named parameters). */
  async findAll(
    query: ListStudentsQueryDto,
  ): Promise<PaginatedResult<StudentDetailResponse>> {
    const qb = this.studentsRepository
      .createQueryBuilder('student')
      .innerJoin('student.user', 'user')
      .addSelect([
        'user.userId',
        'user.firstName',
        'user.lastName',
        'user.email',
      ]);

    if (query.program !== undefined) {
      qb.andWhere('LOWER(student.program) = :program', {
        program: query.program.toLowerCase(),
      });
    }
    if (query.yearLevel !== undefined) {
      qb.andWhere('student.yearLevel = :yearLevel', {
        yearLevel: query.yearLevel,
      });
    }

    // `sort` is whitelisted by the DTO; map it to a fixed column here.
    if (query.sort === 'studentNumber') {
      qb.orderBy('student.studentNumber', 'ASC');
    } else if (query.sort === '-studentNumber') {
      qb.orderBy('student.studentNumber', 'DESC');
    } else {
      qb.orderBy('student.studentId', 'ASC');
    }

    const { skip, take } = toSkipTake(query);
    const [students, total] = await qb.skip(skip).take(take).getManyAndCount();
    return paginate(students.map(toStudentDetailResponse), total, query);
  }

  /** Endpoint 3 — owner (Student), ClinicStaff or Administrator. */
  async findOne(
    studentId: number,
    currentUser: AuthenticatedUser,
  ): Promise<StudentDetailResponse> {
    if (currentUser.role === Role.Student) {
      // Check ownership before existence so students cannot probe IDs.
      const own = await this.studentsRepository.findOne({
        where: { userId: currentUser.userId },
      });
      if (!own || own.studentId !== studentId) {
        throw new ForbiddenException({
          message: 'Access denied.',
          errors: ['You can only view your own student profile.'],
        });
      }
    }
    const student = await this.getStudentOrFail(studentId, true);
    return toStudentDetailResponse(student);
  }

  /** Endpoint 4 — create a profile for an existing user with role Student. */
  async create(dto: CreateStudentDto): Promise<StudentDetailResponse> {
    const user = await this.usersRepository.findOne({
      where: { userId: dto.userId },
    });
    if (!user) {
      throw new NotFoundException({
        message: 'User not found.',
        errors: [`No user exists with ID ${dto.userId}.`],
      });
    }
    if (user.role !== Role.Student) {
      throw new BadRequestException({
        message: 'User is not a student.',
        errors: ['Only users with role Student can have a student profile.'],
      });
    }
    if (
      await this.studentsRepository.exists({ where: { userId: user.userId } })
    ) {
      throw new ConflictException({
        message: 'Student profile already exists.',
        errors: [`User ${user.userId} already has a student profile.`],
      });
    }
    if (
      await this.studentsRepository.exists({
        where: { studentNumber: dto.studentNumber },
      })
    ) {
      throw new ConflictException({
        message: 'Student number is already registered.',
        errors: [`Student number ${dto.studentNumber} is already in use.`],
      });
    }

    const student = await this.studentsRepository.save(
      this.studentsRepository.create({
        userId: user.userId,
        studentNumber: dto.studentNumber,
        program: dto.program,
        yearLevel: dto.yearLevel,
      }),
    );
    student.user = user;
    return toStudentDetailResponse(student);
  }

  /** Endpoint 5 — update program and/or yearLevel. */
  async update(
    studentId: number,
    dto: UpdateStudentDto,
  ): Promise<StudentDetailResponse> {
    if (dto.program === undefined && dto.yearLevel === undefined) {
      throw new BadRequestException({
        message: 'Validation failed.',
        errors: ['Provide at least one of: program, yearLevel.'],
      });
    }
    const student = await this.getStudentOrFail(studentId, true);
    if (dto.program !== undefined) {
      student.program = dto.program;
    }
    if (dto.yearLevel !== undefined) {
      student.yearLevel = dto.yearLevel;
    }
    await this.studentsRepository.update(
      { studentId },
      { program: student.program, yearLevel: student.yearLevel },
    );
    return toStudentDetailResponse(student);
  }

  /** Endpoint 6 — delete only when the student has no applications. */
  async remove(studentId: number): Promise<void> {
    await this.getStudentOrFail(studentId, false);
    if (await this.applicationsRepository.exists({ where: { studentId } })) {
      throw new ConflictException({
        message: 'Student profile cannot be deleted.',
        errors: ['The student has existing applications.'],
      });
    }
    await this.studentsRepository.delete({ studentId });
  }

  /** The student profile linked to a user account, or null. */
  findByUserId(userId: number): Promise<Student | null> {
    return this.studentsRepository.findOne({ where: { userId } });
  }

  private async getStudentOrFail(
    studentId: number,
    withUser: boolean,
  ): Promise<Student> {
    const student = await this.studentsRepository.findOne({
      where: { studentId },
      relations: withUser ? { user: true } : {},
    });
    if (!student) {
      throw new NotFoundException({
        message: 'Student not found.',
        errors: [`No student exists with ID ${studentId}.`],
      });
    }
    return student;
  }
}
