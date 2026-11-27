import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthenticatedUser } from '../common/decorators/current-user.decorator.js';
import { authenticationRequired } from '../common/guards/jwt-auth.guard.js';
import { EnvironmentVariables } from '../config/env.validation.js';
import { UsersService } from '../users/users.service.js';

interface JwtPayload {
  sub: unknown;
  role?: unknown;
}

/**
 * Verifies the Bearer token (HS256 only, signature, expiry, issuer and
 * audience), then re-loads the user from the database. A deleted user gets
 * 401, and the DB role — not the role in the token — is used for RBAC.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService<EnvironmentVariables, true>,
    private readonly usersService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get('JWT_SECRET', { infer: true }),
      algorithms: ['HS256'],
      issuer: config.get('JWT_ISSUER', { infer: true }),
      audience: config.get('JWT_AUDIENCE', { infer: true }),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    if (typeof payload.sub !== 'number' || !Number.isInteger(payload.sub)) {
      throw authenticationRequired();
    }
    const user = await this.usersService.findAuthUser(payload.sub);
    if (!user) {
      throw authenticationRequired();
    }
    return user;
  }
}
