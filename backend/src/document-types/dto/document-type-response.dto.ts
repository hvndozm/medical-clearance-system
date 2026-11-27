import { DocumentType } from '../entities/document-type.entity.js';

/** Public shape of a document type. */
export interface DocumentTypeResponse {
  documentTypeId: number;
  typeName: string;
  description: string | null;
}

export function toDocumentTypeResponse(
  type: DocumentType,
): DocumentTypeResponse {
  return {
    documentTypeId: type.documentTypeId,
    typeName: type.typeName,
    description: type.description,
  };
}
