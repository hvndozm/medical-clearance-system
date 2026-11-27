/**
 * CONTROLLER LAYER — Medical clearances (/api/v1/medical-clearances).
 * Receives the HTTP request, validates the DTO / path params, applies the
 * guards (JWT + @Roles) and calls MedicalClearancesService. Wraps the PDF
 * download in a StreamableFile. No business logic here.
 */
import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe.js';
import { Role } from '../common/enums/role.enum.js';
import { attachmentDisposition } from '../common/utils/safe-path.util.js';
import { IssueClearanceDto } from './dto/issue-clearance.dto.js';
import { ListClearancesQueryDto } from './dto/list-clearances-query.dto.js';
import { MedicalClearancesService } from './medical-clearances.service.js';

@Controller('medical-clearances')
export class MedicalClearancesController {
  constructor(
    private readonly medicalClearancesService: MedicalClearancesService,
  ) {}

  /** C1 — GET /medical-clearances?studentId=&academicYear=&page=&limit= */
  @Get()
  @Roles(Role.Student, Role.ClinicStaff, Role.Administrator)
  findAll(
    @Query() query: ListClearancesQueryDto,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    return this.medicalClearancesService.findAll(query, currentUser);
  }

  /** 19 — POST /medical-clearances */
  @Post()
  @HttpCode(201)
  @Roles(Role.ClinicStaff)
  issue(
    @Body() dto: IssueClearanceDto,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    return this.medicalClearancesService.issue(dto, currentUser);
  }

  /** 20 — GET /medical-clearances/:clearanceId */
  @Get(':clearanceId')
  @Roles(Role.Student, Role.ClinicStaff, Role.Administrator)
  findOne(
    @Param('clearanceId', ParseIdPipe) clearanceId: number,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    return this.medicalClearancesService.findOne(clearanceId, currentUser);
  }

  /** 21 — GET /medical-clearances/:clearanceId/certificate (PDF) */
  @Get(':clearanceId/certificate')
  @Roles(Role.Student, Role.ClinicStaff, Role.Administrator)
  @Header('X-Content-Type-Options', 'nosniff')
  async downloadCertificate(
    @Param('clearanceId', ParseIdPipe) clearanceId: number,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<StreamableFile> {
    const file = await this.medicalClearancesService.getCertificate(
      clearanceId,
      currentUser,
    );
    return new StreamableFile(file.stream, {
      type: 'application/pdf',
      disposition: attachmentDisposition(file.fileName),
      length: file.size,
    });
  }
}
