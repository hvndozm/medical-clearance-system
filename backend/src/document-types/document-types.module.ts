import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MedicalDocument } from '../medical-documents/entities/medical-document.entity.js';
import { DocumentTypesController } from './document-types.controller.js';
import { DocumentTypesService } from './document-types.service.js';
import { DocumentType } from './entities/document-type.entity.js';

/** Document types feature: clinic document categories (rows 7–10). */
@Module({
  imports: [TypeOrmModule.forFeature([DocumentType, MedicalDocument])],
  controllers: [DocumentTypesController],
  providers: [DocumentTypesService],
  exports: [DocumentTypesService, TypeOrmModule],
})
export class DocumentTypesModule {}
