import { IsEnum } from 'class-validator';
import { Semester } from '../../common/enums/semester.enum.js';
import { IsAcademicYear } from '../../common/utils/validation.util.js';

/**
 * Endpoint 12 body: `{ academicYear, semester }`. The studentId comes from
 * the logged-in user's profile, never from the body.
 */
export class CreateApplicationDto {
  @IsAcademicYear()
  academicYear: string;

  @IsEnum(Semester, {
    message: 'semester must be one of: First, Second, Summer',
  })
  semester: Semester;
}
