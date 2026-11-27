import { Type } from 'class-transformer';
import { IsInt, Min, Max } from 'class-validator';
import { MAX_ID } from '../../common/utils/validation.util.js';

/**
 * Endpoint 16 multipart fields: `applicationId`, `documentTypeId` (the
 * `file` part is handled by Multer). Multipart values arrive as strings, so
 * they are converted to numbers first.
 */
export class UploadMedicalDocumentDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_ID)
  applicationId: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_ID)
  documentTypeId: number;
}
