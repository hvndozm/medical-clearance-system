import { Transform } from 'class-transformer';
import { IsInt, IsString, Length, Matches, Max, Min } from 'class-validator';
import {
  STUDENT_NUMBER_MESSAGE,
  STUDENT_NUMBER_PATTERN,
  trim,
} from '../../common/utils/validation.util.js';
import { AccountFieldsDto } from '../../users/dto/account-fields.dto.js';

/**
 * A2 body: `{ firstName, lastName, email, password, studentNumber, program,
 * yearLevel }`. There is no `role` field: sending one is rejected with 400
 * (forbidNonWhitelisted), and the role is always Student.
 */
export class RegisterDto extends AccountFieldsDto {
  @Transform(trim)
  @IsString()
  @Length(1, 30)
  @Matches(STUDENT_NUMBER_PATTERN, { message: STUDENT_NUMBER_MESSAGE })
  studentNumber: string;

  @Transform(trim)
  @IsString()
  @Length(2, 100)
  program: string;

  @IsInt()
  @Min(1)
  @Max(6)
  yearLevel: number;
}
