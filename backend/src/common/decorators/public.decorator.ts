import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marks a route as public (no JWT required). Deny-by-default: every other
 * route needs a valid access token. Used only on login and register.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
