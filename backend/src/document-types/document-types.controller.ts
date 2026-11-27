/**
 * CONTROLLER LAYER — Document types (/api/v1/document-types).
 * Receives the HTTP request, validates the DTO / path params, applies the
 * guards (JWT + @Roles) and calls DocumentTypesService. No business logic here.
 */
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe.js';
import { Role } from '../common/enums/role.enum.js';
import { DocumentTypesService } from './document-types.service.js';
import { CreateDocumentTypeDto } from './dto/create-document-type.dto.js';
import { ReplaceDocumentTypeDto } from './dto/replace-document-type.dto.js';

@Controller('document-types')
export class DocumentTypesController {
  constructor(private readonly documentTypesService: DocumentTypesService) {}

  /** 7 — GET /document-types?page=&limit= */
  @Get()
  @Roles(Role.Student, Role.ClinicStaff, Role.Administrator)
  findAll(@Query() query: PaginationQueryDto) {
    return this.documentTypesService.findAll(query);
  }

  /** 8 — POST /document-types */
  @Post()
  @HttpCode(201)
  @Roles(Role.ClinicStaff)
  create(@Body() dto: CreateDocumentTypeDto) {
    return this.documentTypesService.create(dto);
  }

  /** 9 — PUT /document-types/:documentTypeId */
  @Put(':documentTypeId')
  @HttpCode(200)
  @Roles(Role.ClinicStaff)
  replace(
    @Param('documentTypeId', ParseIdPipe) documentTypeId: number,
    @Body() dto: ReplaceDocumentTypeDto,
  ) {
    return this.documentTypesService.replace(documentTypeId, dto);
  }

  /** 10 — DELETE /document-types/:documentTypeId */
  @Delete(':documentTypeId')
  @HttpCode(204)
  @Roles(Role.ClinicStaff)
  async remove(
    @Param('documentTypeId', ParseIdPipe) documentTypeId: number,
  ): Promise<void> {
    await this.documentTypesService.remove(documentTypeId);
  }
}
