/**
 * SERVICE LAYER — Medical documents.
 * Business rules for uploads: only the owning
 * student, only while the application is Pending or NeedsRevision, real
 * PDF/JPEG/PNG content, random server-side file names, and path-traversal
 * safe downloads. Talks to the database through TypeORM repositories and to
 * local file storage (UPLOAD_DIR) through node:fs.
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { createReadStream, type ReadStream } from 'node:fs';
import { mkdir, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { ApplicationsService } from '../applications/applications.service.js';
import { Application } from '../applications/entities/application.entity.js';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import { ApplicationStatus } from '../common/enums/application-status.enum.js';
import {
  checkUploadedFile,
  CONTENT_TYPE_BY_EXTENSION,
  getExtension,
} from '../common/utils/file-signature.util.js';
import {
  paginate,
  PaginatedResult,
  toSkipTake,
} from '../common/utils/pagination.util.js';
import {
  attachmentDisposition,
  resolveInside,
  sanitizeFileName,
} from '../common/utils/safe-path.util.js';
import { EnvironmentVariables } from '../config/env.validation.js';
import { DocumentType } from '../document-types/entities/document-type.entity.js';
import { ListMedicalDocumentsQueryDto } from './dto/list-medical-documents-query.dto.js';
import {
  MedicalDocumentResponse,
  toMedicalDocumentResponse,
} from './dto/medical-document-response.dto.js';
import { UploadMedicalDocumentDto } from './dto/upload-medical-document.dto.js';
import { MedicalDocument } from './entities/medical-document.entity.js';

/** Statuses in which a student may upload or delete documents. */
const EDITABLE_STATUSES: ApplicationStatus[] = [
  ApplicationStatus.Pending,
  ApplicationStatus.NeedsRevision,
];

/** The parts of a Multer file this service needs. */
export interface UploadedFileData {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface DocumentDownload {
  stream: ReadStream;
  contentType: string;
  disposition: string;
  size: number;
}

@Injectable()
export class MedicalDocumentsService implements OnModuleInit {
  private readonly logger = new Logger(MedicalDocumentsService.name);
  private readonly uploadDir: string;

  constructor(
    @InjectRepository(MedicalDocument)
    private readonly documentsRepository: Repository<MedicalDocument>,
    @InjectRepository(DocumentType)
    private readonly documentTypesRepository: Repository<DocumentType>,
    private readonly applicationsService: ApplicationsService,
    private readonly dataSource: DataSource,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.uploadDir = path.resolve(config.get('UPLOAD_DIR', { infer: true }));
  }

  async onModuleInit(): Promise<void> {
    await mkdir(this.uploadDir, { recursive: true });
  }

  /** Endpoint 15 — document metadata of one application. */
  async findAll(
    query: ListMedicalDocumentsQueryDto,
    currentUser: AuthenticatedUser,
  ): Promise<PaginatedResult<MedicalDocumentResponse>> {
    if (query.applicationId === undefined) {
      throw new BadRequestException({
        message: 'Missing query parameter.',
        errors: ['applicationId is required.'],
      });
    }
    await this.applicationsService.getAccessibleApplication(
      query.applicationId,
      currentUser,
    );

    const [documents, total] = await this.documentsRepository.findAndCount({
      where: { applicationId: query.applicationId },
      relations: { documentType: true },
      order: { documentId: 'ASC' },
      ...toSkipTake(query),
    });
    return paginate(documents.map(toMedicalDocumentResponse), total, query);
  }

  /** Endpoint 16 — validate, store with a random name, save the row. */
  async upload(
    dto: UploadMedicalDocumentDto,
    file: UploadedFileData | undefined,
    currentUser: AuthenticatedUser,
  ): Promise<MedicalDocumentResponse> {
    if (!file) {
      throw new BadRequestException({
        message: 'File is required.',
        errors: ['Attach a PDF, JPEG or PNG file in the "file" field.'],
      });
    }
    const { extension, errors } = checkUploadedFile(file);
    if (errors.length > 0) {
      throw new BadRequestException({ message: 'Invalid file.', errors });
    }

    const application = await this.applicationsService.getAccessibleApplication(
      dto.applicationId,
      currentUser,
    );
    this.assertEditable(application);

    const documentTypeExists = await this.documentTypesRepository.exists({
      where: { documentTypeId: dto.documentTypeId },
    });
    if (!documentTypeExists) {
      throw new NotFoundException({
        message: 'Document type not found.',
        errors: [`No document type exists with ID ${dto.documentTypeId}.`],
      });
    }

    // Random server-side name; the user's file name is never used on disk.
    const storedName = `${randomUUID()}${extension}`;
    const fullPath = this.resolveStoredFile(storedName);
    await writeFile(fullPath, file.buffer, { flag: 'wx' });

    let documentId: number;
    try {
      documentId = await this.dataSource.transaction(async (manager) => {
        const locked = await this.lockApplication(manager, dto.applicationId);
        this.assertEditable(locked);

        const repo = manager.getRepository(MedicalDocument);
        const saved = await repo.save(
          repo.create({
            applicationId: dto.applicationId,
            documentTypeId: dto.documentTypeId,
            originalFileName: sanitizeFileName(file.originalname),
            filePath: storedName,
          }),
        );

        // A new upload answers the clinic's revision request.
        if (locked.status === ApplicationStatus.NeedsRevision) {
          await manager
            .getRepository(Application)
            .update(
              { applicationId: dto.applicationId },
              { status: ApplicationStatus.Pending },
            );
        }
        return saved.documentId;
      });
    } catch (error) {
      await this.deleteStoredFile(storedName);
      throw error;
    }

    const document = await this.documentsRepository.findOneOrFail({
      where: { documentId },
      relations: { documentType: true },
    });
    return toMedicalDocumentResponse(document);
  }

  /** Endpoint 17 — open the stored file for download (owner or ClinicStaff). */
  async getDownload(
    documentId: number,
    currentUser: AuthenticatedUser,
  ): Promise<DocumentDownload> {
    const document = await this.getOrFail(documentId);
    await this.applicationsService.getAccessibleApplication(
      document.applicationId,
      currentUser,
    );

    const fullPath = resolveInside(this.uploadDir, document.filePath);
    const fileStat = fullPath ? await stat(fullPath).catch(() => null) : null;
    if (!fullPath || !fileStat?.isFile()) {
      this.logger.warn(`Stored file for document ${documentId} is missing.`);
      throw this.documentNotFound(documentId);
    }

    return {
      stream: createReadStream(fullPath),
      contentType:
        CONTENT_TYPE_BY_EXTENSION[getExtension(document.filePath)] ??
        'application/octet-stream',
      disposition: attachmentDisposition(document.originalFileName),
      size: fileStat.size,
    };
  }

  /** Endpoint 18 — delete the row and the stored file (owner only). */
  async remove(
    documentId: number,
    currentUser: AuthenticatedUser,
  ): Promise<void> {
    const document = await this.getOrFail(documentId);
    const application = await this.applicationsService.getAccessibleApplication(
      document.applicationId,
      currentUser,
    );
    this.assertEditable(application);

    await this.dataSource.transaction(async (manager) => {
      this.assertEditable(
        await this.lockApplication(manager, document.applicationId),
      );
      await manager.getRepository(MedicalDocument).delete({ documentId });
    });

    await this.deleteStoredFile(document.filePath);
  }

  private assertEditable(application: Application): void {
    if (!EDITABLE_STATUSES.includes(application.status)) {
      throw new ConflictException({
        message: 'Documents cannot be changed.',
        errors: [
          `Documents can only be uploaded or deleted while the application is Pending or NeedsRevision (current status: ${application.status}).`,
        ],
      });
    }
  }

  /** Re-reads the application with a row lock so status checks are race-free. */
  private lockApplication(
    manager: EntityManager,
    applicationId: number,
  ): Promise<Application> {
    return manager.getRepository(Application).findOneOrFail({
      where: { applicationId },
      lock: { mode: 'pessimistic_write' },
    });
  }

  private async getOrFail(documentId: number): Promise<MedicalDocument> {
    const document = await this.documentsRepository.findOne({
      where: { documentId },
    });
    if (!document) {
      throw this.documentNotFound(documentId);
    }
    return document;
  }

  private documentNotFound(documentId: number): NotFoundException {
    return new NotFoundException({
      message: 'Medical document not found.',
      errors: [`No medical document exists with ID ${documentId}.`],
    });
  }

  private resolveStoredFile(storedName: string): string {
    const fullPath = resolveInside(this.uploadDir, storedName);
    if (!fullPath) {
      throw new Error('Stored file path escaped the upload folder.');
    }
    return fullPath;
  }

  /** Removes a stored file; a missing file is fine, other errors are logged. */
  private async deleteStoredFile(storedName: string): Promise<void> {
    const fullPath = resolveInside(this.uploadDir, storedName);
    if (!fullPath) {
      return;
    }
    try {
      await unlink(fullPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.logger.warn(
          `Could not delete stored file ${storedName}: ${(error as Error).message}`,
        );
      }
    }
  }
}
