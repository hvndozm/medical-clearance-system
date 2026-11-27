import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Min, Max } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { MAX_ID } from '../../common/utils/validation.util.js';

/**
 * Endpoint 11 query: `?status=&studentId=&page=&limit=`.
 * `status` is checked against ApplicationStatus in the service so an invalid
 * value gets the message "Invalid application status.".
 */
export class ListApplicationsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_ID)
  studentId?: number;
}
