import 'reflect-metadata';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { NestFactory } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import { AppModule } from './app.module.js';
import { getApiEnv } from './common/env.js';

/** Creates and configures the NestJS application (shared between server startup and tests). */
export async function createApiApp(): Promise<INestApplication> {
  const app = await NestFactory.create(AppModule, { rawBody: true });
  const env = getApiEnv();

  app.use(
    helmet({
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(cookieParser());
  app.enableCors({
    origin: [env.webUrl, env.adminUrl],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Guest-Token', 'X-KHQR-Signature'],
  });

  return app;
}

async function bootstrap(): Promise<void> {
  const app = await createApiApp();
  const env = getApiEnv();
  await app.listen(env.port);
}

const isMainEntry =
  typeof process.argv[1] === 'string' &&
  (process.argv[1].endsWith('main.js') || process.argv[1].endsWith('main.ts'));

if (isMainEntry) {
  bootstrap().catch((err: unknown) => {
    console.error('Failed to start @cv-builder/api:', err);
    process.exit(1);
  });
}
