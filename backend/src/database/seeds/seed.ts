/**
 * Seed script (`npm run seed`).
 *
 * Idempotent: running it again creates nothing that already exists and never
 * overwrites existing passwords. It refuses to run if any SEED_* password is
 * missing or weak. Passwords are hashed with bcrypt (cost 12) and are never
 * logged.
 *
 * Creates:
 *   - 1 Administrator, 1 ClinicStaff, 1 Student user (+ student profile)
 *   - document types: Laboratory Result, Health Form, Chest X-Ray Result
 * and makes sure the CHECK constraints from the entities exist in MySQL.
 */
import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { hashPassword } from '../../common/utils/password.util.js';
import { DataSource, EntityManager } from 'typeorm';
import { FEATURE_MODULES } from '../../feature-modules.js';
import { Role } from '../../common/enums/role.enum.js';
import {
  EnvironmentVariables,
  validateEnv,
} from '../../config/env.validation.js';
import { DocumentType } from '../../document-types/entities/document-type.entity.js';
import { Student } from '../../students/entities/student.entity.js';
import { User } from '../../users/entities/user.entity.js';
import { ensureCheckConstraints } from '../check-constraints.js';
import { buildTypeOrmOptions } from '../typeorm.config.js';

/** Same password policy as register / create user. */
const PASSWORD_RULES: { test: RegExp; message: string }[] = [
  { test: /^.{8,72}$/, message: 'be 8–72 characters long' },
  { test: /[A-Z]/, message: 'contain an uppercase letter' },
  { test: /[a-z]/, message: 'contain a lowercase letter' },
  { test: /[0-9]/, message: 'contain a digit' },
  { test: /[^A-Za-z0-9]/, message: 'contain a special character' },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface SeedUser {
  label: string;
  emailKey: string;
  passwordKey: string;
  firstName: string;
  lastName: string;
  role: Role;
}

const SEED_USERS: SeedUser[] = [
  {
    label: 'Administrator',
    emailKey: 'SEED_ADMIN_EMAIL',
    passwordKey: 'SEED_ADMIN_PASSWORD',
    firstName: 'System',
    lastName: 'Administrator',
    role: Role.Administrator,
  },
  {
    label: 'Clinic staff',
    emailKey: 'SEED_STAFF_EMAIL',
    passwordKey: 'SEED_STAFF_PASSWORD',
    firstName: 'Clinic',
    lastName: 'Nurse',
    role: Role.ClinicStaff,
  },
  {
    label: 'Student',
    emailKey: 'SEED_STUDENT_EMAIL',
    passwordKey: 'SEED_STUDENT_PASSWORD',
    firstName: 'John Carlo',
    lastName: 'Liwag',
    role: Role.Student,
  },
];

const SEED_STUDENT_PROFILE = {
  studentNumber: '2026-00001',
  program: 'BSIT',
  yearLevel: 4,
};

const SEED_DOCUMENT_TYPES: { typeName: string; description: string }[] = [
  {
    typeName: 'Laboratory Result',
    description: 'Medical laboratory test results required by the clinic.',
  },
  {
    typeName: 'Health Form',
    description: 'Completed student health declaration form.',
  },
  {
    typeName: 'Chest X-Ray Result',
    description: 'Official chest X-ray result and reading.',
  },
];

interface ResolvedSeedUser extends SeedUser {
  email: string;
  password: string;
}

/** Reads and checks all SEED_* variables; throws listing every problem. */
function readSeedUsers(): ResolvedSeedUser[] {
  const errors: string[] = [];

  const users = SEED_USERS.map((seed) => {
    const email = (process.env[seed.emailKey] ?? '').trim().toLowerCase();
    const password = process.env[seed.passwordKey] ?? '';

    if (!EMAIL_PATTERN.test(email) || email.length > 254) {
      errors.push(`${seed.emailKey} is missing or not a valid email.`);
    }
    const failed = PASSWORD_RULES.filter((rule) => !rule.test.test(password));
    if (password === '') {
      errors.push(`${seed.passwordKey} is missing.`);
    } else if (failed.length > 0) {
      errors.push(
        `${seed.passwordKey} is too weak: it must ${failed.map((rule) => rule.message).join(', ')}.`,
      );
    }
    return { ...seed, email, password };
  });

  const emails = users.map((user) => user.email);
  if (new Set(emails).size !== emails.length) {
    errors.push(
      'SEED_ADMIN_EMAIL, SEED_STAFF_EMAIL and SEED_STUDENT_EMAIL must be different.',
    );
  }

  if (errors.length > 0) {
    throw new Error(
      `Seed refused to run (check backend/.env):\n  - ${errors.join('\n  - ')}`,
    );
  }
  return users;
}

async function upsertUser(
  manager: EntityManager,
  seed: ResolvedSeedUser,
  logger: Logger,
): Promise<User> {
  const repo = manager.getRepository(User);
  const existing = await repo.findOne({ where: { email: seed.email } });

  if (existing) {
    if (existing.role !== seed.role) {
      throw new Error(
        `${seed.emailKey} already belongs to a user with role ${existing.role}, expected ${seed.role}.`,
      );
    }
    logger.log(`${seed.label} user already exists — skipped.`);
    return existing;
  }

  const user = repo.create({
    firstName: seed.firstName,
    lastName: seed.lastName,
    email: seed.email,
    passwordHash: await hashPassword(seed.password),
    role: seed.role,
  });
  const saved = await repo.save(user);
  logger.log(`${seed.label} user created (UserID ${saved.userId}).`);
  return saved;
}

async function upsertStudentProfile(
  manager: EntityManager,
  user: User,
  logger: Logger,
): Promise<void> {
  const repo = manager.getRepository(Student);

  if (await repo.exists({ where: { userId: user.userId } })) {
    logger.log('Student profile already exists — skipped.');
    return;
  }
  if (
    await repo.exists({
      where: { studentNumber: SEED_STUDENT_PROFILE.studentNumber },
    })
  ) {
    throw new Error(
      `Student number ${SEED_STUDENT_PROFILE.studentNumber} is already used by another user.`,
    );
  }

  const saved = await repo.save(
    repo.create({ userId: user.userId, ...SEED_STUDENT_PROFILE }),
  );
  logger.log(`Student profile created (StudentID ${saved.studentId}).`);
}

async function upsertDocumentTypes(
  manager: EntityManager,
  logger: Logger,
): Promise<void> {
  const repo = manager.getRepository(DocumentType);

  for (const type of SEED_DOCUMENT_TYPES) {
    if (await repo.exists({ where: { typeName: type.typeName } })) {
      logger.log(`Document type "${type.typeName}" already exists — skipped.`);
      continue;
    }
    await repo.save(repo.create(type));
    logger.log(`Document type "${type.typeName}" created.`);
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) =>
        // Fail fast instead of retrying for ~30 seconds when the DB is down.
        buildTypeOrmOptions(config, { retryAttempts: 1, retryDelay: 1000 }),
    }),
    ...FEATURE_MODULES,
  ],
})
class SeedModule {}

async function runSeed(): Promise<void> {
  const logger = new Logger('Seed');
  // Load backend/.env with Node's built-in loader (variables already set in
  // the shell win) so SEED_* can be checked before connecting to MySQL.
  try {
    process.loadEnvFile('.env');
  } catch {
    // No .env file: rely on variables set in the environment.
  }
  const seedUsers = readSeedUsers();

  const app = await NestFactory.createApplicationContext(SeedModule, {
    logger: ['error', 'warn'],
  });
  app.useLogger(['log', 'warn', 'error']);

  try {
    const dataSource = app.get(DataSource);

    const rows: { name: string }[] = await dataSource.query(
      `SELECT TABLE_NAME AS name FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = DATABASE()`,
    );
    const existingTables = new Set(rows.map((row) => row.name));
    const missing = dataSource.entityMetadatas
      .map((metadata) => metadata.tableName)
      .filter((name) => !existingTables.has(name));
    if (missing.length > 0) {
      throw new Error(
        `Tables are missing (${missing.join(', ')}). Start the API once with DB_SYNCHRONIZE=true, then run the seed again.`,
      );
    }

    const addedChecks = await ensureCheckConstraints(dataSource);
    logger.log(
      addedChecks.length > 0
        ? `CHECK constraints added: ${addedChecks.join(', ')}.`
        : 'CHECK constraints already present — skipped.',
    );

    await dataSource.transaction(async (manager) => {
      for (const seed of seedUsers) {
        const user = await upsertUser(manager, seed, logger);
        if (seed.role === Role.Student) {
          await upsertStudentProfile(manager, user, logger);
        }
      }
      await upsertDocumentTypes(manager, logger);
    });

    logger.log('Seed finished.');
  } finally {
    await app.close();
  }
}

try {
  await runSeed();
} catch (error) {
  new Logger('Seed').error(
    error instanceof Error ? error.message : 'Seed failed.',
  );
  process.exitCode = 1;
}
