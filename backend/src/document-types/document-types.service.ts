/**
 * SERVICE LAYER — Document types.
 * Business rules for the clinic's document categories: unique type names,
 * full replacement on PUT, and "not referenced by any medical document" on
 * delete. Talks to the DocumentTypes and MedicalDocuments tables through
 * TypeORM repositories.
 */
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import {
  paginate,
  PaginatedResult,
  toSkipTake,
} from '../common/utils/pagination.util.js';
import { MedicalDocument } from '../medical-documents/entities/medical-document.entity.js';
import { CreateDocumentTypeDto } from './dto/create-document-type.dto.js';
import {
  DocumentTypeResponse,
  toDocumentTypeResponse,
} from './dto/document-type-response.dto.js';
import { ReplaceDocumentTypeDto } from './dto/replace-document-type.dto.js';
import { DocumentType } from './entities/document-type.entity.js';

@Injectable()
export class DocumentTypesService {
  constructor(
    @InjectRepository(DocumentType)
    private readonly documentTypesRepository: Repository<DocumentType>,
    @InjectRepository(MedicalDocument)
    private readonly medicalDocumentsRepository: Repository<MedicalDocument>,
  ) {}

  /** Endpoint 7 — list accepted document categories. */
  async findAll(
    query: PaginationQueryDto,
  ): Promise<PaginatedResult<DocumentTypeResponse>> {
    const [types, total] = await this.documentTypesRepository.findAndCount({
      order: { typeName: 'ASC' },
      ...toSkipTake(query),
    });
    return paginate(types.map(toDocumentTypeResponse), total, query);
  }

  /** Endpoint 8 — create a category (unique name). */
  async create(dto: CreateDocumentTypeDto): Promise<DocumentTypeResponse> {
    await this.assertNameIsFree(dto.typeName);
    const saved = await this.documentTypesRepository.save(
      this.documentTypesRepository.create({
        typeName: dto.typeName,
        description: dto.description ?? null,
      }),
    );
    return toDocumentTypeResponse(saved);
  }

  /** Endpoint 9 — replace all editable fields. */
  async replace(
    documentTypeId: number,
    dto: ReplaceDocumentTypeDto,
  ): Promise<DocumentTypeResponse> {
    const missing: string[] = [];
    if (dto.typeName === undefined) {
      missing.push('typeName is required.');
    }
    if (dto.description === undefined) {
      missing.push('description is required (use null for no description).');
    }
    if (dto.typeName === undefined || dto.description === undefined) {
      throw new BadRequestException({
        message: 'Incomplete replacement data.',
        errors: missing,
      });
    }

    const type = await this.getOrFail(documentTypeId);
    await this.assertNameIsFree(dto.typeName, documentTypeId);

    type.typeName = dto.typeName;
    type.description = dto.description;
    return toDocumentTypeResponse(
      await this.documentTypesRepository.save(type),
    );
  }

  /** Endpoint 10 — delete only when no medical document references it. */
  async remove(documentTypeId: number): Promise<void> {
    await this.getOrFail(documentTypeId);
    if (
      await this.medicalDocumentsRepository.exists({
        where: { documentTypeId },
      })
    ) {
      throw new ConflictException({
        message: 'Document type cannot be deleted.',
        errors: ['Medical documents still reference this document type.'],
      });
    }
    await this.documentTypesRepository.delete({ documentTypeId });
  }

  private async getOrFail(documentTypeId: number): Promise<DocumentType> {
    const type = await this.documentTypesRepository.findOne({
      where: { documentTypeId },
    });
    if (!type) {
      throw new NotFoundException({
        message: 'Document type not found.',
        errors: [`No document type exists with ID ${documentTypeId}.`],
      });
    }
    return type;
  }

  /** Names are compared by the column's case-insensitive collation. */
  private async assertNameIsFree(
    typeName: string,
    exceptId?: number,
  ): Promise<void> {
    const taken = await this.documentTypesRepository.exists({
      where:
        exceptId === undefined
          ? { typeName }
          : { typeName, documentTypeId: Not(exceptId) },
    });
    if (taken) {
      throw new ConflictException({
        message: 'Document type already exists.',
        errors: [`A document type named "${typeName}" already exists.`],
      });
    }
  }
}
