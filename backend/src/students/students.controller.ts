/**
 * CONTROLLER LAYER — Students (/api/v1/students).
 * Receives the HTTP request, validates the DTO / path params, applies the
 * guards (JWT + @Roles) and calls StudentsService. No business logic here.
 */
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe.js';
import { Role } from '../common/enums/role.enum.js';
import { CreateStudentDto } from './dto/create-student.dto.js';
import { ListStudentsQueryDto } from './dto/list-students-query.dto.js';
import { UpdateStudentDto } from './dto/update-student.dto.js';
import { StudentsService } from './students.service.js';

@Controller('students')
export class StudentsController {
  constructor(private readonly studentsService: StudentsService) {}

  /** 2 — GET /students?program=&yearLevel=&sort=&page=&limit= */
  @Get()
  @Roles(Role.ClinicStaff, Role.Administrator)
  findAll(@Query() query: ListStudentsQueryDto) {
    return this.studentsService.findAll(query);
  }

  /** 3 — GET /students/:studentId (owner check in the service) */
  @Get(':studentId')
  @Roles(Role.Student, Role.ClinicStaff, Role.Administrator)
  findOne(
    @Param('studentId', ParseIdPipe) studentId: number,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    return this.studentsService.findOne(studentId, currentUser);
  }

  /** 4 — POST /students */
  @Post()
  @HttpCode(201)
  @Roles(Role.Administrator)
  create(@Body() dto: CreateStudentDto) {
    return this.studentsService.create(dto);
  }

  /** 5 — PATCH /students/:studentId */
  @Patch(':studentId')
  @HttpCode(200)
  @Roles(Role.Administrator)
  update(
    @Param('studentId', ParseIdPipe) studentId: number,
    @Body() dto: UpdateStudentDto,
  ) {
    return this.studentsService.update(studentId, dto);
  }

  /** 6 — DELETE /students/:studentId */
  @Delete(':studentId')
  @HttpCode(204)
  @Roles(Role.Administrator)
  async remove(
    @Param('studentId', ParseIdPipe) studentId: number,
  ): Promise<void> {
    await this.studentsService.remove(studentId);
  }
}
