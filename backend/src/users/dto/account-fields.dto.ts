import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';
import {
  NAME_MESSAGE,
  NAME_PATTERN,
  PASSWORD_MESSAGE,
  PASSWORD_PATTERN,
  trim,
  trimLowerCase,
} from '../../common/utils/validation.util.js';

/**
 * Account fields shared by student registration (A2) and admin account
 * creation (U2).
 */
export class AccountFieldsDto {
  @Transform(trim)
  @IsString()
  @Length(1, 50)
  @Matches(NAME_PATTERN, { message: `firstName ${NAME_MESSAGE}` })
  firstName: string;

  @Transform(trim)
  @IsString()
  @Length(1, 50)
  @Matches(NAME_PATTERN, { message: `lastName ${NAME_MESSAGE}` })
  lastName: string;

  @Transform(trimLowerCase)
  @IsEmail({}, { message: 'email must be a valid email address' })
  @MaxLength(254)
  email: string;

  /** Not trimmed: spaces are allowed inside passwords. */
  @IsString()
  @Length(8, 72)
  @Matches(PASSWORD_PATTERN, { message: PASSWORD_MESSAGE })
  password: string;
}
