/**
 * CONTROLLER LAYER — Authentication (/api/v1/auth).
 * Receives the HTTP request, validates the DTO, applies the guards
 * (@Public, @Roles, login/register rate limit) and calls AuthService.
 * No business logic here.
 */
import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  CurrentUser,
  type AuthenticatedUser,
} from '../common/decorators/current-user.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { Role } from '../common/enums/role.enum.js';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

/** 5 requests per minute per IP on login and register (brute-force protection). */
const AUTH_RATE_LIMIT = { default: { limit: 5, ttl: 60_000 } };

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /** A1 — POST /auth/login */
  @Post('login')
  @Public()
  @Throttle(AUTH_RATE_LIMIT)
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  /** A2 — POST /auth/register */
  @Post('register')
  @Public()
  @Throttle(AUTH_RATE_LIMIT)
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  /** A3 — GET /auth/me */
  @Get('me')
  @Roles(Role.Student, Role.ClinicStaff, Role.Administrator)
  me(@CurrentUser() currentUser: AuthenticatedUser) {
    return this.authService.me(currentUser.userId);
  }
}
