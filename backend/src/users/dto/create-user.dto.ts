import { IsEnum } from 'class-validator';
import { Role } from '../../common/enums/role.enum.js';
import { AccountFieldsDto } from './account-fields.dto.js';

/** U2 body: `{ firstName, lastName, email, password, role }`. */
export class CreateUserDto extends AccountFieldsDto {
  @IsEnum(Role, {
    message: 'role must be one of: Student, ClinicStaff, Administrator',
  })
  role: Role;
}
