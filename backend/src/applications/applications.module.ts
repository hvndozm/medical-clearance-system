import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MedicalClearance } from '../medical-clearances/entities/medical-clearance.entity.js';
import { MedicalDocument } from '../medical-documents/entities/medical-document.entity.js';
import { StudentsModule } from '../students/students.module.js';
import { ApplicationsController } from './applications.controller.js';
import { ApplicationsService } from './applications.service.js';
import { Application } from './entities/application.entity.js';

/** Applications feature: clearance applications and clinic review (rows 11–14). */
@Module({
  imports: [
    TypeOrmModule.forFeature([Application, MedicalDocument, MedicalClearance]),
    StudentsModule,
  ],
  controllers: [ApplicationsController],
  providers: [ApplicationsService],
  exports: [ApplicationsService, TypeOrmModule],
})
export class ApplicationsModule {}
