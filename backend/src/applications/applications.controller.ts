/**
 * CONTROLLER LAYER — Applications (/api/v1/applications).
 * Receives the HTTP request, validates the DTO / path params, applies the
 * guards (JWT + @Roles) and calls ApplicationsService, passing the current
 * user for ownership checks. No business logic here.
 */
import {
  Body,
  Controller,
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
import { ApplicationsService } from './applications.service.js';
import { CreateApplicationDto } from './dto/create-application.dto.js';
import { ListApplicationsQueryDto } from './dto/list-applications-query.dto.js';
import { ReviewApplicationDto } from './dto/review-application.dto.js';

@Controller('applications')
export class ApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  /** 11 — GET /applications?status=&studentId=&page=&limit= */
  @Get()
  @Roles(Role.Student, Role.ClinicStaff)
  findAll(
    @Query() query: ListApplicationsQueryDto,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    return this.applicationsService.findAll(query, currentUser);
  }

  /** 12 — POST /applications */
  @Post()
  @HttpCode(201)
  @Roles(Role.Student)
  create(
    @Body() dto: CreateApplicationDto,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    return this.applicationsService.create(dto, currentUser);
  }

  /** 13 — GET /applications/:applicationId */
  @Get(':applicationId')
  @Roles(Role.Student, Role.ClinicStaff)
  findOne(
    @Param('applicationId', ParseIdPipe) applicationId: number,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    return this.applicationsService.findOne(applicationId, currentUser);
  }

  /** 14 — PATCH /applications/:applicationId (clinic review) */
  @Patch(':applicationId')
  @HttpCode(200)
  @Roles(Role.ClinicStaff)
  review(
    @Param('applicationId', ParseIdPipe) applicationId: number,
    @Body() dto: ReviewApplicationDto,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    return this.applicationsService.review(applicationId, dto, currentUser);
  }
}
