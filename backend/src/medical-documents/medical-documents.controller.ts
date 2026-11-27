/**
 * CONTROLLER LAYER — Medical documents (/api/v1/medical-documents).
 * Receives the HTTP request, lets Multer read the upload into memory (5 MB,
 * 1 file), validates the DTO / path params, applies the guards (JWT +
 * @Roles) and calls MedicalDocumentsService. Wraps downloads in a
 * StreamableFile. No business logic here.
 */
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../common/decorators/current-user.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe.js';
import { Role } from '../common/enums/role.enum.js';
import { ListMedicalDocumentsQueryDto } from './dto/list-medical-documents-query.dto.js';
import { UploadMedicalDocumentDto } from './dto/upload-medical-document.dto.js';
import {
  MedicalDocumentsService,
  type UploadedFileData,
} from './medical-documents.service.js';

/** 5 MB upload limit. */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

@Controller('medical-documents')
export class MedicalDocumentsController {
  constructor(
    private readonly medicalDocumentsService: MedicalDocumentsService,
  ) {}

  /** 15 — GET /medical-documents?applicationId= */
  @Get()
  @Roles(Role.Student, Role.ClinicStaff)
  findAll(
    @Query() query: ListMedicalDocumentsQueryDto,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    return this.medicalDocumentsService.findAll(query, currentUser);
  }

  /**
   * 16 — POST /medical-documents (multipart: applicationId, documentTypeId,
   * file). No `dest`/`storage` is set, so Multer keeps the file in memory
   * (memoryStorage) and nothing touches the disk before validation.
   */
  @Post()
  @HttpCode(201)
  @Roles(Role.Student)
  @UseInterceptors(
    FileInterceptor('file', {
      // preservePath: keep any path in the client file name so it can be
      // rejected (see checkUploadedFile). The other limits stop oversized
      // or excessive multipart form fields.
      preservePath: true,
      limits: {
        fileSize: MAX_UPLOAD_BYTES,
        files: 1,
        fields: 10,
        fieldSize: 1024,
        parts: 12,
      },
    }),
  )
  upload(
    @Body() dto: UploadMedicalDocumentDto,
    @UploadedFile() file: UploadedFileData | undefined,
    @CurrentUser() currentUser: AuthenticatedUser,
  ) {
    return this.medicalDocumentsService.upload(dto, file, currentUser);
  }

  /** 17 — GET /medical-documents/:documentId (binary download) */
  @Get(':documentId')
  @Roles(Role.Student, Role.ClinicStaff)
  @Header('X-Content-Type-Options', 'nosniff')
  async download(
    @Param('documentId', ParseIdPipe) documentId: number,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<StreamableFile> {
    const file = await this.medicalDocumentsService.getDownload(
      documentId,
      currentUser,
    );
    return new StreamableFile(file.stream, {
      type: file.contentType,
      disposition: file.disposition,
      length: file.size,
    });
  }

  /** 18 — DELETE /medical-documents/:documentId */
  @Delete(':documentId')
  @HttpCode(204)
  @Roles(Role.Student)
  async remove(
    @Param('documentId', ParseIdPipe) documentId: number,
    @CurrentUser() currentUser: AuthenticatedUser,
  ): Promise<void> {
    await this.medicalDocumentsService.remove(documentId, currentUser);
  }
}
