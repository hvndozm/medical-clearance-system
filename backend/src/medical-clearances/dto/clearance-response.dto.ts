import { Semester } from '../../common/enums/semester.enum.js';
import { MedicalClearance } from '../entities/medical-clearance.entity.js';

/** Endpoint 19 response (never the certificate path). */
export interface IssuedClearanceResponse {
  clearanceId: number;
  applicationId: number;
  clearanceNumber: string;
  issuedBy: number;
  issuedAt: Date;
}

/** Endpoints C1 / 20: clearance + student and term details. */
export interface ClearanceResponse extends IssuedClearanceResponse {
  issuedByName: string;
  studentId: number;
  studentNumber: string;
  firstName: string;
  lastName: string;
  academicYear: string;
  semester: Semester;
}

export function toIssuedClearanceResponse(
  clearance: MedicalClearance,
): IssuedClearanceResponse {
  return {
    clearanceId: clearance.clearanceId,
    applicationId: clearance.applicationId,
    clearanceNumber: clearance.clearanceNumber,
    issuedBy: clearance.issuedBy,
    issuedAt: clearance.issuedAt,
  };
}

/** Requires application.student.user and issuer to be loaded. */
export function toClearanceResponse(
  clearance: MedicalClearance,
): ClearanceResponse {
  const application = clearance.application;
  const student = application?.student;
  const issuer = clearance.issuer;
  return {
    ...toIssuedClearanceResponse(clearance),
    issuedByName: issuer ? `${issuer.firstName} ${issuer.lastName}` : '',
    studentId: application?.studentId ?? 0,
    studentNumber: student?.studentNumber ?? '',
    firstName: student?.user?.firstName ?? '',
    lastName: student?.user?.lastName ?? '',
    academicYear: application?.academicYear ?? '',
    semester: application?.semester ?? Semester.First,
  };
}
