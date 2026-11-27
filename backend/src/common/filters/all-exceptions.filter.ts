import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';

interface ErrorBody {
  statusCode: number;
  message: string;
  errors: string[];
}

const INTERNAL_ERROR: ErrorBody = {
  statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
  message: 'Internal server error.',
  errors: [],
};

function errorCode(value: unknown): string | undefined {
  if (typeof value === 'object' && value !== null && 'code' in value) {
    const code = (value as { code: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

/**
 * Global exception filter: turns EVERY error into the standard error format.
 * Unknown errors become a generic 500 — stack traces, SQL,
 * table names and file paths are logged server-side only, never returned.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const request = context.getRequest<Request>();
    const response = context.getResponse<Response>();

    const body = this.toErrorBody(exception, request);

    if (body.statusCode >= 500) {
      this.logger.error(
        `${request.method} ${request.originalUrl} failed`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    if (response.headersSent) {
      return;
    }
    response.status(body.statusCode).json({
      success: false,
      statusCode: body.statusCode,
      message: body.message,
      errors: body.errors,
      timestamp: new Date().toISOString(),
    });
  }

  private toErrorBody(exception: unknown, request: Request): ErrorBody {
    if (exception instanceof ThrottlerException) {
      return {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        message: 'Too many requests. Please try again later.',
        errors: [],
      };
    }

    if (exception instanceof HttpException) {
      return this.fromHttpException(exception, request);
    }

    if (exception instanceof QueryFailedError) {
      return this.fromDatabaseError(exception);
    }

    const bodyError = this.fromBodyParserError(exception);
    if (bodyError) {
      return bodyError;
    }

    if (errorCode(exception) === 'LIMIT_FILE_SIZE') {
      return this.fileTooLarge();
    }

    return INTERNAL_ERROR;
  }

  private fromHttpException(
    exception: HttpException,
    request: Request,
  ): ErrorBody {
    const statusCode = exception.getStatus();

    if (statusCode >= 500) {
      return INTERNAL_ERROR;
    }

    if (
      exception instanceof PayloadTooLargeException &&
      errorCode(exception.cause) === 'LIMIT_FILE_SIZE'
    ) {
      return this.fileTooLarge();
    }

    // Nest wraps Express body-parser errors in an HttpException and keeps
    // the original as `cause`; replace the parser's own wording.
    const bodyError = this.fromBodyParserError(exception.cause);
    if (bodyError) {
      return bodyError;
    }

    const response = exception.getResponse();
    let message = typeof response === 'string' ? response : exception.message;
    let errors: string[] = [];

    if (typeof response === 'object' && response !== null) {
      const { message: rawMessage, errors: rawErrors } = response as {
        message?: unknown;
        errors?: unknown;
      };
      if (typeof rawMessage === 'string') {
        message = rawMessage;
      } else if (Array.isArray(rawMessage)) {
        // Default ValidationPipe shape: message is a list of field errors.
        message = 'Validation failed.';
        errors = toStringArray(rawMessage);
      }
      if (Array.isArray(rawErrors)) {
        errors = toStringArray(rawErrors);
      }
    }

    // Nest's built-in 404 for unknown routes: "Cannot GET /path".
    if (
      exception instanceof NotFoundException &&
      message.startsWith('Cannot ')
    ) {
      return {
        statusCode,
        message: 'Route not found.',
        errors: [`${request.method} ${request.path} does not exist.`],
      };
    }

    return { statusCode, message, errors };
  }

  private fromDatabaseError(exception: QueryFailedError): ErrorBody {
    switch (errorCode(exception.driverError)) {
      case 'ER_DUP_ENTRY':
        return {
          statusCode: HttpStatus.CONFLICT,
          message: 'Duplicate record.',
          errors: ['A record with the same unique value already exists.'],
        };
      case 'ER_ROW_IS_REFERENCED_2':
        return {
          statusCode: HttpStatus.CONFLICT,
          message: 'Record is in use.',
          errors: ['The record is still referenced by other records.'],
        };
      case 'ER_NO_REFERENCED_ROW_2':
        return {
          statusCode: HttpStatus.CONFLICT,
          message: 'Related record not found.',
          errors: ['A referenced record does not exist.'],
        };
      default:
        return INTERNAL_ERROR;
    }
  }

  /** Malformed JSON (400) and bodies over the 100 kb limit (413). */
  private fromBodyParserError(error: unknown): ErrorBody | null {
    const type =
      typeof error === 'object' && error !== null && 'type' in error
        ? (error as { type: unknown }).type
        : undefined;
    if (type === 'entity.parse.failed') {
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        message: 'Malformed JSON request body.',
        errors: ['The request body is not valid JSON.'],
      };
    }
    if (type === 'entity.too.large') {
      return {
        statusCode: HttpStatus.PAYLOAD_TOO_LARGE,
        message: 'Request body is too large.',
        errors: ['The request body must not be larger than 100 KB.'],
      };
    }
    return null;
  }

  private fileTooLarge(): ErrorBody {
    return {
      statusCode: HttpStatus.BAD_REQUEST,
      message: 'File must not be larger than 5 MB.',
      errors: [],
    };
  }
}
