import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min, Max } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { MAX_ID } from '../../common/utils/validation.util.js';

/**
 * Endpoint 15 query: `?applicationId=&page=&limit=`. `applicationId` is
 * required; a missing value is reported by the service as
 * 400 "Missing query parameter.".
 */
export class ListMedicalDocumentsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_ID)
  applicationId?: number;
}
