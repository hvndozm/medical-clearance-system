import { Student } from '../entities/student.entity.js';

/** Public shape of a student profile. */
export interface StudentResponse {
  studentId: number;
  userId: number;
  studentNumber: string;
  program: string;
  yearLevel: number;
}

/** Student profile plus the linked user's name and email (never passwordHash). */
export interface StudentDetailResponse extends StudentResponse {
  firstName: string;
  lastName: string;
  email: string;
}

export function toStudentResponse(student: Student): StudentResponse {
  return {
    studentId: student.studentId,
    userId: student.userId,
    studentNumber: student.studentNumber,
    program: student.program,
    yearLevel: student.yearLevel,
  };
}

/** Requires `student.user` to be loaded. */
export function toStudentDetailResponse(
  student: Student,
): StudentDetailResponse {
  return {
    ...toStudentResponse(student),
    firstName: student.user?.firstName ?? '',
    lastName: student.user?.lastName ?? '',
    email: student.user?.email ?? '',
  };
}
