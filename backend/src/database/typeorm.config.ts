import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { EnvironmentVariables } from '../config/env.validation.js';
import { AppNamingStrategy } from './naming.strategy.js';

/**
 * Shared TypeORM connection options, used by the API (AppModule) and by the
 * seed script so both always connect the same way.
 */
export function buildTypeOrmOptions(
  config: ConfigService<EnvironmentVariables, true>,
  overrides: Pick<TypeOrmModuleOptions, 'retryAttempts' | 'retryDelay'> = {},
): TypeOrmModuleOptions {
  return {
    type: 'mysql',
    host: config.get('DB_HOST', { infer: true }),
    port: config.get('DB_PORT', { infer: true }),
    username: config.get('DB_USERNAME', { infer: true }),
    password: config.get('DB_PASSWORD', { infer: true }),
    database: config.get('DB_DATABASE', { infer: true }),
    synchronize: config.get('DB_SYNCHRONIZE', { infer: true }),
    autoLoadEntities: true,
    charset: 'utf8mb4',
    timezone: 'Z',
    logging: false,
    namingStrategy: new AppNamingStrategy(),
    ...overrides,
  };
}
