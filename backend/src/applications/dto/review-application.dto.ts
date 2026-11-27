import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApplicationStatus } from '../../common/enums/application-status.enum.js';
import { trim } from '../../common/utils/validation.util.js';

/** Statuses clinic staff may set (Pending is only set by the system). */
export const REVIEW_STATUSES = [
  ApplicationStatus.UnderReview,
  ApplicationStatus.NeedsRevision,
  ApplicationStatus.Approved,
  ApplicationStatus.Rejected,
] as const;

/** Statuses that require review remarks. */
export const REMARKS_REQUIRED_STATUSES: ApplicationStatus[] = [
  ApplicationStatus.NeedsRevision,
  ApplicationStatus.Rejected,
];

/**
 * Endpoint 14 body: `{ status?, reviewRemarks? }` (at least one).
 * "Remarks are required for NeedsRevision / Rejected" is checked in
 * ApplicationsService.review against the resulting state, so remarks already
 * stored on the application also count.
 */
export class ReviewApplicationDto {
  @IsOptional()
  @IsIn(REVIEW_STATUSES, {
    message:
      'status must be one of: UnderReview, NeedsRevision, Approved, Rejected',
  })
  status?: ApplicationStatus;

  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'reviewRemarks must be a string' })
  @MaxLength(500)
  reviewRemarks?: string | null;
}
