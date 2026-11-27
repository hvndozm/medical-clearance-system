import { durationToSeconds, validateEnv } from './env.validation.js';

/** A complete, valid configuration (placeholder values only). */
const valid = (): Record<string, unknown> => ({
  PORT: '3000',
  NODE_ENV: 'development',
  FRONTEND_ORIGIN: 'http://localhost:5173',
  DB_HOST: 'localhost',
  DB_PORT: '3306',
  DB_USERNAME: 'mcs_app',
  DB_PASSWORD: 'placeholder',
  DB_DATABASE: 'medical_clearance_db',
  DB_SYNCHRONIZE: 'true',
  JWT_SECRET: 'x'.repeat(32),
  JWT_EXPIRES_IN: '1h',
  JWT_ISSUER: 'medical-clearance-api',
  JWT_AUDIENCE: 'medical-clearance-clients',
  MAIL_ENABLED: 'false',
});

describe('validateEnv', () => {
  it('accepts a complete configuration and converts types', () => {
    const env = validateEnv(valid());
    expect(env.PORT).toBe(3000);
    expect(env.DB_SYNCHRONIZE).toBe(true);
    expect(env.MAIL_ENABLED).toBe(false);
    expect(env.UPLOAD_DIR).toBe('storage/uploads');
  });

  it('refuses to start without JWT_SECRET', () => {
    const config = valid();
    delete config.JWT_SECRET;
    expect(() => validateEnv(config)).toThrow(/JWT_SECRET is required/);
  });

  it('refuses a JWT_SECRET shorter than 32 characters', () => {
    expect(() => validateEnv({ ...valid(), JWT_SECRET: 'short' })).toThrow(
      /at least 32 characters/,
    );
  });

  it('refuses missing database settings', () => {
    const config = valid();
    delete config.DB_HOST;
    delete config.DB_PASSWORD;
    expect(() => validateEnv(config)).toThrow(
      /DB_HOST is required[\s\S]*DB_PASSWORD is required/,
    );
  });

  it('requires SMTP settings only when MAIL_ENABLED=true', () => {
    expect(() => validateEnv({ ...valid(), MAIL_ENABLED: 'true' })).toThrow(
      /SMTP_USER is required when MAIL_ENABLED=true/,
    );
  });

  it('refuses DB_SYNCHRONIZE=true in production', () => {
    expect(() => validateEnv({ ...valid(), NODE_ENV: 'production' })).toThrow(
      /DB_SYNCHRONIZE must be false/,
    );
  });
});

describe('durationToSeconds', () => {
  it.each([
    ['3600', 3600],
    ['15m', 900],
    ['1h', 3600],
    ['1d', 86400],
  ])('%s → %i', (value, seconds) => {
    expect(durationToSeconds(value)).toBe(seconds);
  });
});
