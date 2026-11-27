/**
 * SERVICE LAYER — Certificates (PDFKit).
 * Generates the A4 PDF medical clearance certificate into CERTIFICATE_DIR
 * with a random UUID file name, and resolves / deletes stored certificates
 * safely (path-traversal guard). No database access here.
 */
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import { Semester } from '../common/enums/semester.enum.js';
import { resolveInside } from '../common/utils/safe-path.util.js';
import { EnvironmentVariables } from '../config/env.validation.js';

export interface CertificateData {
  clearanceNumber: string;
  studentName: string;
  studentNumber: string;
  program: string;
  yearLevel: number;
  academicYear: string;
  semester: Semester;
  issuedAt: Date;
  issuedByName: string;
}

const SYSTEM_TITLE = 'University Campus Health and Medical Clearance System';

const COLORS = {
  navy: '#12355b',
  teal: '#0f7c80',
  text: '#1f2933',
  muted: '#5f6b7a',
  line: '#c9d6df',
};

const SEMESTER_LABEL: Record<Semester, string> = {
  [Semester.First]: 'First Semester',
  [Semester.Second]: 'Second Semester',
  [Semester.Summer]: 'Summer Term',
};

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

@Injectable()
export class CertificateService implements OnModuleInit {
  private readonly logger = new Logger(CertificateService.name);
  private readonly certificateDir: string;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    this.certificateDir = path.resolve(
      config.get('CERTIFICATE_DIR', { infer: true }),
    );
  }

  async onModuleInit(): Promise<void> {
    await mkdir(this.certificateDir, { recursive: true });
  }

  /** Writes the PDF and returns its stored (relative) file name. */
  async generate(data: CertificateData): Promise<string> {
    const fileName = `${randomUUID()}.pdf`;
    const fullPath = this.resolveOrThrow(fileName);

    const doc = new PDFDocument({
      size: 'A4',
      margin: 0,
      info: {
        Title: `Medical Clearance Certificate ${data.clearanceNumber}`,
        Author: SYSTEM_TITLE,
        Subject: 'Medical Clearance Certificate',
      },
    });
    const output = createWriteStream(fullPath, { flags: 'wx' });
    const finished = new Promise<void>((resolve, reject) => {
      output.on('finish', resolve);
      output.on('error', reject);
      doc.on('error', reject);
    });
    doc.pipe(output);
    this.draw(doc, data);
    doc.end();

    try {
      await finished;
    } catch (error) {
      await this.delete(fileName);
      throw error;
    }
    return fileName;
  }

  /** Absolute path of an existing certificate, or null if missing / unsafe. */
  async getExistingPath(fileName: string): Promise<{
    fullPath: string;
    size: number;
  } | null> {
    const fullPath = resolveInside(this.certificateDir, fileName);
    if (!fullPath) {
      return null;
    }
    const fileStat = await stat(fullPath).catch(() => null);
    return fileStat?.isFile() ? { fullPath, size: fileStat.size } : null;
  }

  /** Removes a certificate file; a missing file is fine. */
  async delete(fileName: string): Promise<void> {
    const fullPath = resolveInside(this.certificateDir, fileName);
    if (!fullPath) {
      return;
    }
    try {
      await unlink(fullPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.logger.warn(
          `Could not delete certificate ${fileName}: ${(error as Error).message}`,
        );
      }
    }
  }

  private resolveOrThrow(fileName: string): string {
    const fullPath = resolveInside(this.certificateDir, fileName);
    if (!fullPath) {
      throw new Error('Certificate path escaped the certificate folder.');
    }
    return fullPath;
  }

  /** Page layout (A4 = 595 × 842 pt). */
  private draw(doc: PDFKit.PDFDocument, data: CertificateData): void {
    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const margin = 48;
    const contentX = margin + 32;
    const contentWidth = pageWidth - 2 * contentX;

    // Frame: outer navy border, inner teal hairline.
    doc
      .lineWidth(3)
      .strokeColor(COLORS.navy)
      .rect(margin, margin, pageWidth - 2 * margin, pageHeight - 2 * margin)
      .stroke();
    doc
      .lineWidth(0.75)
      .strokeColor(COLORS.teal)
      .rect(
        margin + 8,
        margin + 8,
        pageWidth - 2 * (margin + 8),
        pageHeight - 2 * (margin + 8),
      )
      .stroke();

    // Header band.
    doc
      .rect(margin + 8, margin + 8, pageWidth - 2 * (margin + 8), 6)
      .fill(COLORS.teal);

    doc
      .fillColor(COLORS.teal)
      .font('Helvetica-Bold')
      .fontSize(11)
      .text(SYSTEM_TITLE.toUpperCase(), contentX, 110, {
        width: contentWidth,
        align: 'center',
        characterSpacing: 0.8,
      });

    doc
      .fillColor(COLORS.navy)
      .font('Helvetica-Bold')
      .fontSize(22)
      .text('MEDICAL CLEARANCE CERTIFICATE', contentX, 148, {
        width: contentWidth,
        align: 'center',
      });

    // Everything below is positioned from where the previous text ended,
    // so nothing overlaps even if a line wraps.
    const accentY = doc.y + 10;
    doc
      .moveTo(pageWidth / 2 - 60, accentY)
      .lineTo(pageWidth / 2 + 60, accentY)
      .lineWidth(1.5)
      .strokeColor(COLORS.teal)
      .stroke();

    doc
      .fillColor(COLORS.muted)
      .font('Helvetica')
      .fontSize(11)
      .text(`Clearance No. ${data.clearanceNumber}`, contentX, accentY + 12, {
        width: contentWidth,
        align: 'center',
      });

    // Body.
    doc
      .fillColor(COLORS.text)
      .font('Helvetica')
      .fontSize(13)
      .text('This is to certify that', contentX, doc.y + 40, {
        width: contentWidth,
        align: 'center',
      });

    doc
      .fillColor(COLORS.navy)
      .font('Helvetica-Bold')
      .fontSize(24)
      .text(data.studentName, contentX, doc.y + 14, {
        width: contentWidth,
        align: 'center',
      });

    const afterName = doc.y + 8;
    doc
      .moveTo(contentX + 60, afterName)
      .lineTo(pageWidth - contentX - 60, afterName)
      .lineWidth(0.75)
      .strokeColor(COLORS.line)
      .stroke();

    doc
      .fillColor(COLORS.text)
      .font('Helvetica')
      .fontSize(13)
      .text(
        'has complied with the medical requirements and is medically cleared for enrollment ' +
          `for the ${SEMESTER_LABEL[data.semester]}, Academic Year ${data.academicYear}.`,
        contentX + 20,
        afterName + 18,
        { width: contentWidth - 40, align: 'center', lineGap: 4 },
      );

    // Details table.
    const rows: [string, string][] = [
      ['Student Number', data.studentNumber],
      ['Program', data.program],
      ['Year Level', String(data.yearLevel)],
      ['Academic Year', data.academicYear],
      ['Semester', SEMESTER_LABEL[data.semester]],
      ['Date Issued', formatDate(data.issuedAt)],
      ['Issued By', data.issuedByName],
    ];
    const tableX = contentX + 50;
    const tableWidth = contentWidth - 100;
    const labelWidth = 140;
    const rowHeight = 26;
    let y = doc.y + 34;

    doc.rect(tableX, y, tableWidth, rowHeight * rows.length).fill('#f3f8f9');
    rows.forEach(([label, value], index) => {
      const rowY = y + index * rowHeight;
      if (index > 0) {
        doc
          .moveTo(tableX, rowY)
          .lineTo(tableX + tableWidth, rowY)
          .lineWidth(0.5)
          .strokeColor(COLORS.line)
          .stroke();
      }
      doc
        .fillColor(COLORS.muted)
        .font('Helvetica')
        .fontSize(10.5)
        .text(label, tableX + 14, rowY + 8, { width: labelWidth - 14 });
      doc
        .fillColor(COLORS.text)
        .font('Helvetica-Bold')
        .fontSize(10.5)
        .text(value, tableX + labelWidth, rowY + 8, {
          width: tableWidth - labelWidth - 14,
          lineBreak: false,
          ellipsis: true,
        });
    });
    y += rowHeight * rows.length;
    doc
      .rect(
        tableX,
        y - rowHeight * rows.length,
        tableWidth,
        rowHeight * rows.length,
      )
      .lineWidth(0.75)
      .strokeColor(COLORS.line)
      .stroke();

    // Signature block.
    const signatureY = y + 80;
    const signatureX = pageWidth - contentX - 200;
    doc
      .fillColor(COLORS.text)
      .font('Helvetica-Bold')
      .fontSize(12)
      .text(data.issuedByName, signatureX, signatureY, {
        width: 200,
        align: 'center',
      });
    doc
      .moveTo(signatureX, signatureY + 18)
      .lineTo(signatureX + 200, signatureY + 18)
      .lineWidth(0.75)
      .strokeColor(COLORS.text)
      .stroke();
    doc
      .fillColor(COLORS.muted)
      .font('Helvetica')
      .fontSize(10)
      .text('Issuing Clinic Staff', signatureX, signatureY + 24, {
        width: 200,
        align: 'center',
      });

    // Footer.
    doc
      .fillColor(COLORS.muted)
      .font('Helvetica-Oblique')
      .fontSize(9)
      .text(
        `This certificate is system-generated by the ${SYSTEM_TITLE}. ` +
          `Clearance No. ${data.clearanceNumber}.`,
        contentX,
        pageHeight - margin - 52,
        { width: contentWidth, align: 'center' },
      );
  }
}
