import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { trim } from '../../common/utils/validation.util.js';

/**
 * Endpoint 5 body: `{ program?, yearLevel? }`. At least one field is
 * required (checked in StudentsService.update).
 */
export class UpdateStudentDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 100)
  program?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(6)
  yearLevel?: number;
}
