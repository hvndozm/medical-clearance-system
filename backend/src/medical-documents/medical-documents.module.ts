import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApplicationsModule } from '../applications/applications.module.js';
import { DocumentType } from '../document-types/entities/document-type.entity.js';
import { MedicalDocument } from './entities/medical-document.entity.js';
import { MedicalDocumentsController } from './medical-documents.controller.js';
import { MedicalDocumentsService } from './medical-documents.service.js';

/** Medical documents feature: uploads, downloads, deletes (rows 15–18). */
@Module({
  imports: [
    TypeOrmModule.forFeature([MedicalDocument, DocumentType]),
    ApplicationsModule,
  ],
  controllers: [MedicalDocumentsController],
  providers: [MedicalDocumentsService],
  exports: [TypeOrmModule],
})
export class MedicalDocumentsModule {}
