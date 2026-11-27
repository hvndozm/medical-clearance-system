/**
 * CONTROLLER LAYER — Users (/api/v1/users).
 * Receives the HTTP request, validates the DTO / path params, applies the
 * guards (JWT + @Roles) and calls UsersService. No business logic here.
 */
import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe.js';
import { Role } from '../common/enums/role.enum.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { ListUsersQueryDto } from './dto/list-users-query.dto.js';
import { UsersService } from './users.service.js';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  /** U1 — GET /users?role=&page=&limit= */
  @Get()
  @Roles(Role.Administrator)
  findAll(@Query() query: ListUsersQueryDto) {
    return this.usersService.findAll(query);
  }

  /** U2 — POST /users */
  @Post()
  @Roles(Role.Administrator)
  create(@Body() dto: CreateUserDto) {
    return this.usersService.create(dto);
  }

  /** 1 — GET /users/:userId (owner or Administrator; checked in the service) */
  @Get(':userId')
  @Roles(Role.Student, Role.ClinicStaff, Role.Administrator)
  findOne(
    @Param('userId', ParseIdPipe) userId: number,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    return this.usersService.findOne(userId, currentUser);
  }
}
