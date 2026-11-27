/**
 * SERVICE LAYER — Users.
 * Holds the business rules for user accounts (unique email, password
 * hashing, owner-or-admin access) and talks to the Users table through the
 * TypeORM repository. Receives the authenticated user as a parameter; never
 * reads the HTTP request.
 */
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import { Role } from '../common/enums/role.enum.js';
import { hashPassword } from '../common/utils/password.util.js';
import {
  paginate,
  PaginatedResult,
  toSkipTake,
} from '../common/utils/pagination.util.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { ListUsersQueryDto } from './dto/list-users-query.dto.js';
import {
  AccountProfileResponse,
  toAccountProfileResponse,
  toUserResponse,
  UserResponse,
} from './dto/user-response.dto.js';
import { User } from './entities/user.entity.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  /** U1 — list users, optionally filtered by role. */
  async findAll(
    query: ListUsersQueryDto,
  ): Promise<PaginatedResult<UserResponse>> {
    const [users, total] = await this.usersRepository.findAndCount({
      where: query.role ? { role: query.role } : {},
      order: { userId: 'ASC' },
      ...toSkipTake(query),
    });
    return paginate(users.map(toUserResponse), total, query);
  }

  /** U2 — an administrator creates an account with any role. */
  async create(dto: CreateUserDto): Promise<UserResponse> {
    if (await this.emailExists(dto.email)) {
      throw new ConflictException({
        message: 'Email is already registered.',
        errors: ['Use a different email address.'],
      });
    }
    const user = this.usersRepository.create({
      firstName: dto.firstName,
      lastName: dto.lastName,
      email: dto.email,
      passwordHash: await hashPassword(dto.password),
      role: dto.role,
    });
    return toUserResponse(await this.usersRepository.save(user));
  }

  /** Endpoint 1 — the account owner or an Administrator views one account. */
  async findOne(
    userId: number,
    currentUser: AuthenticatedUser,
  ): Promise<UserResponse> {
    // Check ownership first so non-admins cannot probe which IDs exist.
    if (
      currentUser.role !== Role.Administrator &&
      currentUser.userId !== userId
    ) {
      throw new ForbiddenException({
        message: 'Access denied.',
        errors: ['You can only view your own account.'],
      });
    }
    const user = await this.usersRepository.findOne({ where: { userId } });
    if (!user) {
      throw new NotFoundException({
        message: 'User not found.',
        errors: [`No user exists with ID ${userId}.`],
      });
    }
    return toUserResponse(user);
  }

  /** A3 — the current user with their student profile (or null). */
  async findProfile(userId: number): Promise<AccountProfileResponse> {
    const user = await this.usersRepository.findOne({
      where: { userId },
      relations: { student: true },
    });
    if (!user) {
      throw new NotFoundException({
        message: 'User not found.',
        errors: [`No user exists with ID ${userId}.`],
      });
    }
    return toAccountProfileResponse(user, user.student);
  }

  /** Used by JwtStrategy on every request: re-load the user from the DB. */
  async findAuthUser(userId: number): Promise<AuthenticatedUser | null> {
    const user = await this.usersRepository.findOne({ where: { userId } });
    if (!user) {
      return null;
    }
    return {
      userId: user.userId,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
    };
  }

  /** Used by login only: the one place that loads the password hash. */
  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();
  }

  emailExists(email: string): Promise<boolean> {
    return this.usersRepository.exists({ where: { email } });
  }
}
