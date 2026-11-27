import { IsInt, Min, Max } from 'class-validator';
import { MAX_ID } from '../../common/utils/validation.util.js';

/** Endpoint 19 body: `{ applicationId }`. */
export class IssueClearanceDto {
  @IsInt()
  @Min(1)
  @Max(MAX_ID)
  applicationId: number;
}
