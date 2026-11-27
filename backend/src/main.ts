import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import type { Request, Response } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { AppValidationPipe } from './common/pipes/app-validation.pipe.js';
import { validationExceptionFactory } from './common/utils/validation.util.js';
import { EnvironmentVariables } from './config/env.validation.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    // Quiet startup: hide Nest's module/route bootstrap logs.
    logger: ['error', 'warn'],
  });
  const config = app.get(ConfigService<EnvironmentVariables, true>);

  app.setGlobalPrefix('api/v1');

  // HTTP hardening (Lab 06): security headers, strict CORS, small bodies.
  app.use(helmet());
  app.disable('x-powered-by');
  // Only FRONTEND_ORIGIN gets CORS headers; any other browser origin gets
  // none, so the browser blocks it. Requests without an Origin header
  // (Postman, curl, same-origin) are not affected by CORS.
  const frontendOrigin = config.get('FRONTEND_ORIGIN', { infer: true });
  app.enableCors({
    origin: (
      origin: string | undefined,
      callback: (error: Error | null, allow?: boolean) => void,
    ) => callback(null, origin === frontendOrigin),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Authorization', 'Content-Type'],
  });
  app.useBodyParser('json', { limit: '100kb' });
  app.useBodyParser('urlencoded', { limit: '100kb', extended: true });

  // Input validation (Lab 06): drop unknown fields and reject them with 400.
  app.useGlobalPipes(
    new AppValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: validationExceptionFactory,
    }),
  );

  app.enableShutdownHooks();

  await app.init();
  // Paths outside /api/v1 (e.g. /storage/uploads/...) never reach Nest's
  // router: answer them with a 404 in the standard error format too.
  app
    .getHttpAdapter()
    .getInstance()
    .use((request: Request, response: Response) => {
      response.status(404).json({
        success: false,
        statusCode: 404,
        message: 'Route not found.',
        errors: [`${request.method} ${request.path} does not exist.`],
        timestamp: new Date().toISOString(),
      });
    });

  const port = config.get('PORT', { infer: true });
  await app.listen(port);
  // Re-enable normal logs for runtime messages (e.g. mail, warnings).
  app.useLogger(['log', 'warn', 'error']);
  new Logger('Bootstrap').log(`API running on http://localhost:${port}/api/v1`);
}

await bootstrap();
