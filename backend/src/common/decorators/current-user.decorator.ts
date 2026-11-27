import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { Role } from '../enums/role.enum.js';

/** The user attached to the request by JwtStrategy (always re-loaded from the DB). */
export interface AuthenticatedUser {
  userId: number;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
}

export type AuthenticatedRequest = Request & { user?: AuthenticatedUser };

/**
 * Injects the authenticated user into a controller method, so services
 * receive it as a plain parameter and never read `req` themselves.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedUser | undefined =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
