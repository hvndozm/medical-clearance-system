import { Transform } from 'class-transformer';
import { IsString, Length, MaxLength, ValidateIf } from 'class-validator';
import { trim } from '../../common/utils/validation.util.js';

/**
 * Endpoint 9 body (PUT = full replacement): `{ typeName, description }`.
 * Both keys are required; `description` may be null. A missing key is
 * reported by DocumentTypesService as 400 "Incomplete replacement data.",
 * so the field rules below only run when the key is present.
 */
export class ReplaceDocumentTypeDto {
  @ValidateIf((dto: ReplaceDocumentTypeDto) => dto.typeName !== undefined)
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  typeName?: string;

  @ValidateIf(
    (dto: ReplaceDocumentTypeDto) =>
      dto.description !== undefined && dto.description !== null,
  )
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  description?: string | null;
}
