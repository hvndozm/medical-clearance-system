/**
 * Environment validation (Lab 06 – Secret Management).
 *
 * Runs once when ConfigModule loads `.env`. If a required variable is missing
 * or invalid, the app refuses to start and prints every problem found, so a
 * misconfigured server never runs with weak or missing secrets.
 */

export interface EnvironmentVariables {
  PORT: number;
  NODE_ENV: 'development' | 'production' | 'test';
  FRONTEND_ORIGIN: string;

  DB_HOST: string;
  DB_PORT: number;
  DB_USERNAME: string;
  DB_PASSWORD: string;
  DB_DATABASE: string;
  DB_SYNCHRONIZE: boolean;

  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  JWT_ISSUER: string;
  JWT_AUDIENCE: string;

  UPLOAD_DIR: string;
  CERTIFICATE_DIR: string;

  MAIL_ENABLED: boolean;
  SMTP_HOST: string;
  SMTP_PORT: number;
  SMTP_USER: string;
  SMTP_PASS: string;
  MAIL_FROM: string;
}

const NODE_ENVS = ['development', 'production', 'test'] as const;

const DURATION_PATTERN = /^(\d+)([smhd]?)$/;
const UNIT_SECONDS: Record<string, number> = {
  '': 1,
  s: 1,
  m: 60,
  h: 3600,
  d: 86400,
};

/** Converts a validated JWT_EXPIRES_IN value ("3600", "15m", "1h", "1d") to seconds. */
export function durationToSeconds(value: string): number {
  const match = DURATION_PATTERN.exec(value);
  if (!match) {
    throw new Error(`Invalid duration: ${value}`);
  }
  return Number(match[1]) * UNIT_SECONDS[match[2]];
}

function readString(
  config: Record<string, unknown>,
  key: string,
  errors: string[],
  defaultValue?: string,
): string {
  const raw = config[key];
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (value !== '') {
    return value;
  }
  if (defaultValue !== undefined) {
    return defaultValue;
  }
  errors.push(`${key} is required.`);
  return '';
}

function readInt(
  config: Record<string, unknown>,
  key: string,
  errors: string[],
  defaultValue?: number,
): number {
  const text = readString(
    config,
    key,
    errors,
    defaultValue === undefined ? undefined : String(defaultValue),
  );
  if (text === '') {
    return 0;
  }
  const value = Number(text);
  if (!Number.isInteger(value) || value < 1 || value > 65535) {
    errors.push(`${key} must be an integer between 1 and 65535.`);
  }
  return value;
}

function readBoolean(
  config: Record<string, unknown>,
  key: string,
  errors: string[],
  defaultValue: boolean,
): boolean {
  const text = readString(config, key, errors, String(defaultValue));
  if (text !== 'true' && text !== 'false') {
    errors.push(`${key} must be "true" or "false".`);
  }
  return text === 'true';
}

export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const errors: string[] = [];

  const nodeEnv = readString(config, 'NODE_ENV', errors, 'development');
  if (!(NODE_ENVS as readonly string[]).includes(nodeEnv)) {
    errors.push(`NODE_ENV must be one of: ${NODE_ENVS.join(', ')}.`);
  }

  const env: EnvironmentVariables = {
    PORT: readInt(config, 'PORT', errors, 3000),
    NODE_ENV: nodeEnv as EnvironmentVariables['NODE_ENV'],
    FRONTEND_ORIGIN: readString(config, 'FRONTEND_ORIGIN', errors),

    DB_HOST: readString(config, 'DB_HOST', errors),
    DB_PORT: readInt(config, 'DB_PORT', errors),
    DB_USERNAME: readString(config, 'DB_USERNAME', errors),
    DB_PASSWORD: readString(config, 'DB_PASSWORD', errors),
    DB_DATABASE: readString(config, 'DB_DATABASE', errors),
    DB_SYNCHRONIZE: readBoolean(config, 'DB_SYNCHRONIZE', errors, false),

    JWT_SECRET: readString(config, 'JWT_SECRET', errors),
    JWT_EXPIRES_IN: readString(config, 'JWT_EXPIRES_IN', errors, '1h'),
    JWT_ISSUER: readString(config, 'JWT_ISSUER', errors),
    JWT_AUDIENCE: readString(config, 'JWT_AUDIENCE', errors),

    UPLOAD_DIR: readString(config, 'UPLOAD_DIR', errors, 'storage/uploads'),
    CERTIFICATE_DIR: readString(
      config,
      'CERTIFICATE_DIR',
      errors,
      'storage/certificates',
    ),

    MAIL_ENABLED: readBoolean(config, 'MAIL_ENABLED', errors, false),
    SMTP_HOST: readString(config, 'SMTP_HOST', errors, ''),
    SMTP_PORT: readInt(config, 'SMTP_PORT', errors, 465),
    SMTP_USER: readString(config, 'SMTP_USER', errors, ''),
    SMTP_PASS: readString(config, 'SMTP_PASS', errors, ''),
    MAIL_FROM: readString(config, 'MAIL_FROM', errors, ''),
  };

  if (env.JWT_SECRET !== '' && env.JWT_SECRET.length < 32) {
    errors.push('JWT_SECRET must be at least 32 characters long.');
  }

  if (
    !DURATION_PATTERN.test(env.JWT_EXPIRES_IN) ||
    durationToSeconds(env.JWT_EXPIRES_IN) < 1
  ) {
    errors.push(
      'JWT_EXPIRES_IN must be a number of seconds or a value like 15m, 1h, 1d.',
    );
  }

  if (env.MAIL_ENABLED) {
    for (const key of [
      'SMTP_HOST',
      'SMTP_USER',
      'SMTP_PASS',
      'MAIL_FROM',
    ] as const) {
      if (env[key] === '') {
        errors.push(`${key} is required when MAIL_ENABLED=true.`);
      }
    }
  }

  if (env.NODE_ENV === 'production' && env.DB_SYNCHRONIZE) {
    errors.push('DB_SYNCHRONIZE must be false when NODE_ENV=production.');
  }

  if (errors.length > 0) {
    throw new Error(
      `Invalid environment configuration (check backend/.env):\n  - ${errors.join('\n  - ')}`,
    );
  }

  return env;
}
