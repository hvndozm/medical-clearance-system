import { MedicalDocument } from '../entities/medical-document.entity.js';

/** Public metadata of an uploaded document (never the stored file path). */
export interface MedicalDocumentResponse {
  documentId: number;
  applicationId: number;
  documentTypeId: number;
  typeName: string;
  originalFileName: string;
  uploadedAt: Date;
}

/** Requires `document.documentType` to be loaded. */
export function toMedicalDocumentResponse(
  document: MedicalDocument,
): MedicalDocumentResponse {
  return {
    documentId: document.documentId,
    applicationId: document.applicationId,
    documentTypeId: document.documentTypeId,
    typeName: document.documentType?.typeName ?? '',
    originalFileName: document.originalFileName,
    uploadedAt: document.uploadedAt,
  };
}
