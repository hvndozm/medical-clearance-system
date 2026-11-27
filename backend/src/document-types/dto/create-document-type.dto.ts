import { Transform } from 'class-transformer';
import { IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { trim } from '../../common/utils/validation.util.js';

/** Endpoint 8 body: `{ typeName, description }` (description may be null or omitted). */
export class CreateDocumentTypeDto {
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  typeName: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(255)
  description?: string | null;
}
