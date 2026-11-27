import { Module } from '@nestjs/common';
import { CertificateService } from './certificate.service.js';

/** PDF certificate generation (PDFKit). */
@Module({
  providers: [CertificateService],
  exports: [CertificateService],
})
export class CertificatesModule {}
