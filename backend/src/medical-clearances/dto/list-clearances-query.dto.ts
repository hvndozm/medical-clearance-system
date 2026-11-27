import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min, Max } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { IsAcademicYear, MAX_ID } from '../../common/utils/validation.util.js';

/** Endpoint C1 query: `?studentId=&academicYear=&page=&limit=`. */
export class ListClearancesQueryDto extends PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_ID)
  studentId?: number;

  @IsOptional()
  @IsAcademicYear()
  academicYear?: string;
}
