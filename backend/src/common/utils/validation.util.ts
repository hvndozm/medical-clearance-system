import { BadRequestException, ValidationError } from '@nestjs/common';
import type { TransformFnParams } from 'class-transformer';
import { registerDecorator, type ValidationOptions } from 'class-validator';

/** Shared validation patterns. */
export const NAME_PATTERN = /^[\p{L} .'-]+$/u;
export const NAME_MESSAGE =
  "must contain only letters, spaces, periods (.), apostrophes (') and hyphens (-)";

export const PASSWORD_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/;
export const PASSWORD_MESSAGE =
  'password must contain at least one uppercase letter, one lowercase letter, one digit and one special character';

export const STUDENT_NUMBER_PATTERN = /^[0-9A-Za-z-]+$/;
export const STUDENT_NUMBER_MESSAGE =
  'studentNumber must contain only letters, digits and hyphens';

/** class-transformer helpers: trim strings (and lower-case emails). */
export const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

export const trimLowerCase = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

function flatten(errors: ValidationError[], parentPath = ''): string[] {
  return errors.flatMap((error) => {
    const path = parentPath
      ? `${parentPath}.${error.property}`
      : error.property;
    const own = Object.values(error.constraints ?? {}).map((message) =>
      parentPath ? `${path}: ${message}` : message,
    );
    return [...own, ...flatten(error.children ?? [], path)];
  });
}

/** Used by the global ValidationPipe: 400 "Validation failed." + field messages. */
export function validationExceptionFactory(
  errors: ValidationError[],
): BadRequestException {
  return new BadRequestException({
    message: 'Validation failed.',
    errors: flatten(errors),
  });
}

/**
 * academicYear: "YYYY-YYYY" where the second year is the first year + 1
 * (e.g. "2026-2027").
 */
export function IsAcademicYear(options?: ValidationOptions): PropertyDecorator {
  return (target: object, propertyName: string | symbol) => {
    registerDecorator({
      name: 'isAcademicYear',
      target: target.constructor,
      propertyName: String(propertyName),
      options: {
        message:
          'academicYear must use the format YYYY-YYYY with consecutive years (e.g. 2026-2027)',
        ...options,
      },
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== 'string') {
            return false;
          }
          const match = /^(\d{4})-(\d{4})$/.exec(value);
          return match !== null && Number(match[2]) === Number(match[1]) + 1;
        },
      },
    });
  };
}

/** Largest value of a MySQL INT column: upper bound for every id / page. */
export const MAX_ID = 2_147_483_647;
