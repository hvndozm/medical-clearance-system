import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator.js';
import { AuthenticatedUser } from '../decorators/current-user.decorator.js';

/** Thrown for every missing, invalid, expired or tampered access token. */
export function authenticationRequired(): UnauthorizedException {
  return new UnauthorizedException({
    message: 'Authentication required.',
    errors: ['The access token is missing, invalid, or expired.'],
  });
}

/**
 * Global guard (APP_GUARD): requires a valid JWT on every route except the
 * ones marked @Public(). Token checks are done by JwtStrategy.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  override canActivate(context: ExecutionContext) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }
    return super.canActivate(context);
  }

  override handleRequest<TUser = AuthenticatedUser>(
    error: unknown,
    user: TUser | false,
  ): TUser {
    if (error || !user) {
      throw authenticationRequired();
    }
    return user;
  }
}
