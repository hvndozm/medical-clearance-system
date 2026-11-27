import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { ROLES_KEY } from '../decorators/roles.decorator.js';
import { AuthenticatedRequest } from '../decorators/current-user.decorator.js';
import { Role } from '../enums/role.enum.js';
import { authenticationRequired } from './jwt-auth.guard.js';

/**
 * Global guard (APP_GUARD), runs after JwtAuthGuard: allows the route only if
 * the user's role — loaded from the database, not trusted from the token — is
 * listed in @Roles(). A non-public route without @Roles() is open to any
 * authenticated user. Record ownership is checked later in the services.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) {
      return true;
    }

    const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
    if (!user) {
      throw authenticationRequired();
    }

    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(
      ROLES_KEY,
      targets,
    );
    if (!roles || roles.length === 0 || roles.includes(user.role)) {
      return true;
    }

    throw new ForbiddenException({
      message: 'Access denied.',
      errors: ['Your role is not allowed to perform this action.'],
    });
  }
}
