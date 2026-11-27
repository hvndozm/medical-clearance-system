/**
 * SERVICE LAYER — Authentication.
 * Business rules for login (constant-time style credential check, JWT
 * issuing) and student self-registration (User + Student profile created in
 * ONE database transaction). Talks to the database through UsersService and
 * TypeORM repositories; never reads the HTTP request.
 */
import {
  ConflictException,
  Injectable,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomBytes } from 'node:crypto';
import { DataSource } from 'typeorm';
import { Role } from '../common/enums/role.enum.js';
import { hashPassword, verifyPassword } from '../common/utils/password.util.js';
import {
  durationToSeconds,
  EnvironmentVariables,
} from '../config/env.validation.js';
import { Student } from '../students/entities/student.entity.js';
import {
  AccountProfileResponse,
  toAccountProfileResponse,
  toUserResponse,
  UserResponse,
} from '../users/dto/user-response.dto.js';
import { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

export interface LoginResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  user: UserResponse;
}

@Injectable()
export class AuthService implements OnModuleInit {
  /** bcrypt hash of a random value, compared when the email is unknown. */
  private dummyHash = '';
  private readonly expiresInSeconds: number;

  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly dataSource: DataSource,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.expiresInSeconds = durationToSeconds(
      config.get('JWT_EXPIRES_IN', { infer: true }),
    );
  }

  async onModuleInit(): Promise<void> {
    this.dummyHash = await hashPassword(randomBytes(32).toString('hex'));
  }

  /** A1 — same 401 for unknown email and wrong password (no user enumeration). */
  async login(dto: LoginDto): Promise<LoginResponse> {
    const user = await this.usersService.findByEmailWithPassword(dto.email);

    // Always run bcrypt, even for an unknown email, so both cases take
    // about the same time.
    const passwordMatches = await verifyPassword(
      dto.password,
      user?.passwordHash ?? this.dummyHash,
    );
    if (!user || !passwordMatches) {
      throw new UnauthorizedException({
        message: 'Invalid email or password.',
        errors: [],
      });
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.userId,
      role: user.role,
    });
    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: this.expiresInSeconds,
      user: toUserResponse(user),
    };
  }

  /** A2 — create a Student user and their profile in one transaction. */
  async register(dto: RegisterDto): Promise<AccountProfileResponse> {
    // Hash before opening the transaction (bcrypt is slow on purpose).
    const passwordHash = await hashPassword(dto.password);

    return this.dataSource.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const students = manager.getRepository(Student);

      if (await users.exists({ where: { email: dto.email } })) {
        throw new ConflictException({
          message: 'Email is already registered.',
          errors: ['Use a different email address or log in.'],
        });
      }
      if (
        await students.exists({ where: { studentNumber: dto.studentNumber } })
      ) {
        throw new ConflictException({
          message: 'Student number is already registered.',
          errors: [`Student number ${dto.studentNumber} is already in use.`],
        });
      }

      const user = await users.save(
        users.create({
          firstName: dto.firstName,
          lastName: dto.lastName,
          email: dto.email,
          passwordHash,
          role: Role.Student,
        }),
      );
      const student = await students.save(
        students.create({
          userId: user.userId,
          studentNumber: dto.studentNumber,
          program: dto.program,
          yearLevel: dto.yearLevel,
        }),
      );
      return toAccountProfileResponse(user, student);
    });
  }

  /** A3 — current user + student profile (null when there is none). */
  me(userId: number): Promise<AccountProfileResponse> {
    return this.usersService.findProfile(userId);
  }
}
