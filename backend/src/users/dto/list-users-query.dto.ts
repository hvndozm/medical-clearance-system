import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto.js';
import { Role } from '../../common/enums/role.enum.js';

/** U1 query: `?role=&page=&limit=`. */
export class ListUsersQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(Role, {
    message: 'role must be one of: Student, ClinicStaff, Administrator',
  })
  role?: Role;
}
