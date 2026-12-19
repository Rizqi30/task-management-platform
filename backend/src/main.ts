import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AUTH_COOKIE_NAME } from './auth/auth.constants';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const configService = app.get(ConfigService);

  const allowedOrigins = (
    configService.get<string>('CORS_ORIGIN') ?? 'http://localhost:3000'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.use(cookieParser());

  // Proportional CSRF defense-in-depth for cookie-based auth on mutating methods
  app.use((req: Request, res: Response, next: NextFunction) => {
    const mutatingMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
    if (!mutatingMethods.has(req.method)) {
      return next();
    }

    const fetchSite = req.headers['sec-fetch-site'];
    if (fetchSite === 'cross-site') {
      return res.status(403).json({
        statusCode: 403,
        message: 'Cross-site state-changing requests are forbidden',
      });
    }

    const origin = req.headers.origin;
    const host = req.headers.host;
    const sameOriginAllowed =
      host !== undefined &&
      (origin === `http://${host}` || origin === `https://${host}`);

    if (origin && !allowedOrigins.includes(origin) && !sameOriginAllowed) {
      return res.status(403).json({
        statusCode: 403,
        message: 'Origin not allowed',
      });
    }

    return next();
  });

  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const port = Number(configService.get<string>('PORT') ?? 3001);

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Task Management Platform API')
    .setDescription(
      'REST API for Task Management Platform using PostgreSQL (Prisma) and MongoDB event tracking (Mongoose). Authenticated endpoints require an HttpOnly JWT cookie (`access_token`).',
    )
    .setVersion('1.0')
    .addCookieAuth(AUTH_COOKIE_NAME)
    .build();

  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, swaggerDocument);
  
  await app.listen(port);
}
void bootstrap();
