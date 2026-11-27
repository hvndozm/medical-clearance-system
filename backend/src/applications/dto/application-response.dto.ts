import { ApplicationStatus } from '../../common/enums/application-status.enum.js';
import { Semester } from '../../common/enums/semester.enum.js';
import { MedicalDocument } from '../../medical-documents/entities/medical-document.entity.js';
import { Application } from '../entities/application.entity.js';

/** Public shape of an application. Dates serialize as ISO 8601 strings. */
export interface ApplicationResponse {
  applicationId: number;
  studentId: number;
  academicYear: string;
  semester: Semester;
  status: ApplicationStatus;
  submittedAt: Date;
  reviewedBy: number | null;
  reviewedAt: Date | null;
  reviewRemarks: string | null;
}

/** Document metadata shown inside an application (no file path). */
export interface ApplicationDocumentItem {
  documentId: number;
  documentTypeId: number;
  typeName: string;
  originalFileName: string;
  uploadedAt: Date;
}

/** Endpoint 13: application + its documents + whether a clearance exists. */
export interface ApplicationDetailResponse extends ApplicationResponse {
  documents: ApplicationDocumentItem[];
  hasClearance: boolean;
  clearanceId: number | null;
}

export function toApplicationResponse(
  application: Application,
): ApplicationResponse {
  return {
    applicationId: application.applicationId,
    studentId: application.studentId,
    academicYear: application.academicYear,
    semester: application.semester,
    status: application.status,
    submittedAt: application.submittedAt,
    reviewedBy: application.reviewedBy,
    reviewedAt: application.reviewedAt,
    reviewRemarks: application.reviewRemarks,
  };
}

export function toApplicationDocumentItem(
  document: MedicalDocument,
): ApplicationDocumentItem {
  return {
    documentId: document.documentId,
    documentTypeId: document.documentTypeId,
    typeName: document.documentType?.typeName ?? '',
    originalFileName: document.originalFileName,
    uploadedAt: document.uploadedAt,
  };
}

/** Requires `medicalDocuments.documentType` and `clearance` to be loaded. */
export function toApplicationDetailResponse(
  application: Application,
): ApplicationDetailResponse {
  const documents = [...(application.medicalDocuments ?? [])].sort(
    (a, b) => a.documentId - b.documentId,
  );
  return {
    ...toApplicationResponse(application),
    documents: documents.map(toApplicationDocumentItem),
    hasClearance: Boolean(application.clearance),
    clearanceId: application.clearance?.clearanceId ?? null,
  };
}
