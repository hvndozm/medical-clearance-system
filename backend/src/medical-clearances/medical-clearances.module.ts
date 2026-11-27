import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Application } from '../applications/entities/application.entity.js';
import { CertificatesModule } from '../certificates/certificates.module.js';
import { MailModule } from '../mail/mail.module.js';
import { StudentsModule } from '../students/students.module.js';
import { MedicalClearance } from './entities/medical-clearance.entity.js';
import { MedicalClearancesController } from './medical-clearances.controller.js';
import { MedicalClearancesService } from './medical-clearances.service.js';

/** Medical clearances feature: issue, list, view, download (rows C1, 19–21). */
@Module({
  imports: [
    TypeOrmModule.forFeature([MedicalClearance, Application]),
    StudentsModule,
    CertificatesModule,
    MailModule,
  ],
  controllers: [MedicalClearancesController],
  providers: [MedicalClearancesService],
  exports: [TypeOrmModule],
})
export class MedicalClearancesModule {}
