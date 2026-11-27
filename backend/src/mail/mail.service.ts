/**
 * SERVICE LAYER — Mail (nodemailer, Gmail SMTP).
 * Sends the "clearance issued" notification to the student's stored email
 * only. Plain text + HTML with every user value HTML-escaped. It never
 * throws to the caller: failures are logged as warnings without SMTP
 * credentials. With MAIL_ENABLED=false nothing is sent.
 */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import { Semester } from '../common/enums/semester.enum.js';
import { EnvironmentVariables } from '../config/env.validation.js';

export interface ClearanceMailRecipient {
  email: string;
  firstName: string;
  lastName: string;
}

export interface ClearanceMailDetails {
  clearanceNumber: string;
  academicYear: string;
  semester: Semester;
  issuedAt: Date;
}

const SYSTEM_TITLE = 'University Campus Health and Medical Clearance System';

const SEMESTER_LABEL: Record<Semester, string> = {
  [Semester.First]: 'First Semester',
  [Semester.Second]: 'Second Semester',
  [Semester.Summer]: 'Summer Term',
};

/** Escapes text for safe use inside HTML. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly enabled: boolean;
  private readonly from: string;
  private readonly transporter: Transporter | null;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    this.enabled = config.get('MAIL_ENABLED', { infer: true });
    this.from = config.get('MAIL_FROM', { infer: true });
    const port = config.get('SMTP_PORT', { infer: true });

    this.transporter = this.enabled
      ? nodemailer.createTransport({
          host: config.get('SMTP_HOST', { infer: true }),
          port,
          secure: port === 465,
          auth: {
            user: config.get('SMTP_USER', { infer: true }),
            pass: config.get('SMTP_PASS', { infer: true }),
          },
        })
      : null;
  }

  /** Notifies a student that their clearance was issued. Never throws. */
  async sendClearanceIssued(
    student: ClearanceMailRecipient,
    clearance: ClearanceMailDetails,
  ): Promise<void> {
    if (!this.enabled || !this.transporter) {
      this.logger.log('Email skipped (MAIL_ENABLED=false)');
      return;
    }

    const term = `${SEMESTER_LABEL[clearance.semester]}, Academic Year ${clearance.academicYear}`;
    const issuedOn = clearance.issuedAt.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    const text = [
      `Hello ${student.firstName} ${student.lastName},`,
      '',
      `Your medical clearance ${clearance.clearanceNumber} for the ${term} was issued on ${issuedOn}.`,
      'You are medically cleared for enrollment.',
      '',
      `Log in to the ${SYSTEM_TITLE} to download your certificate.`,
      '',
      'Campus Clinic',
    ].join('\n');

    const html = `<!doctype html>
<html><body style="font-family:Arial,Helvetica,sans-serif;color:#1f2933;line-height:1.5">
<p>Hello ${escapeHtml(student.firstName)} ${escapeHtml(student.lastName)},</p>
<p>Your medical clearance <strong>${escapeHtml(clearance.clearanceNumber)}</strong> for the
${escapeHtml(term)} was issued on ${escapeHtml(issuedOn)}.
You are medically cleared for enrollment.</p>
<p>Log in to the ${escapeHtml(SYSTEM_TITLE)} to download your certificate.</p>
<p style="color:#0f7c80">Campus Clinic</p>
</body></html>`;

    try {
      await this.transporter.sendMail({
        from: this.from,
        to: student.email,
        subject: `Your medical clearance has been issued (${clearance.clearanceNumber})`,
        text,
        html,
      });
      this.logger.log(`Clearance email sent for ${clearance.clearanceNumber}.`);
    } catch (error) {
      // Log only the error code: messages can echo server responses.
      const code = (error as { code?: unknown }).code;
      this.logger.warn(
        `Clearance email for ${clearance.clearanceNumber} could not be sent` +
          (typeof code === 'string' ? ` (${code}).` : '.'),
      );
    }
  }
}
