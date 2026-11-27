import { Transform } from 'class-transformer';
import { IsInt, IsString, Length, Matches, Max, Min } from 'class-validator';
import {
  STUDENT_NUMBER_MESSAGE,
  STUDENT_NUMBER_PATTERN,
  trim,
  MAX_ID,
} from '../../common/utils/validation.util.js';

/** Endpoint 4 body: `{ userId, studentNumber, program, yearLevel }`. */
export class CreateStudentDto {
  @IsInt()
  @Min(1)
  @Max(MAX_ID)
  userId: number;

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
