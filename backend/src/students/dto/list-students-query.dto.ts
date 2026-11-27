import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { trim } from '../../common/utils/validation.util.js';

/** Whitelisted sort values (anything else → 400). */
export const STUDENT_SORT_VALUES = ['studentNumber', '-studentNumber'] as const;
export type StudentSort = (typeof STUDENT_SORT_VALUES)[number];

/** Endpoint 2 query: `?program=&yearLevel=&sort=&page=&limit=`. */
export class ListStudentsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  program?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(6)
  yearLevel?: number;

  @IsOptional()
  @IsIn(STUDENT_SORT_VALUES, {
    message: 'sort must be one of: studentNumber, -studentNumber',
  })
  sort?: StudentSort;
}
