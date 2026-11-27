import { Role } from '../../common/enums/role.enum.js';
import {
  StudentResponse,
  toStudentResponse,
} from '../../students/dto/student-response.dto.js';
import { Student } from '../../students/entities/student.entity.js';
import { User } from '../entities/user.entity.js';

/** Public shape of a user. Never contains passwordHash. */
export interface UserResponse {
  userId: number;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
}

/** A user together with their student profile (null for staff/admins). */
export interface AccountProfileResponse extends UserResponse {
  student: StudentResponse | null;
}

export function toUserResponse(user: User): UserResponse {
  return {
    userId: user.userId,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
  };
}

export function toAccountProfileResponse(
  user: User,
  student: Student | null | undefined,
): AccountProfileResponse {
  return {
    ...toUserResponse(user),
    student: student ? toStudentResponse(student) : null,
  };
}
