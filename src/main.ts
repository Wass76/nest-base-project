import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import * as express from 'express';
import * as path from 'path';
import { AppModule } from './app.module';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { I18nValidationPipe } from 'nestjs-i18n';
import { AppLoggerService } from './common/logging/app-logger.service';

function isLocalhostOrigin(origin: string): boolean {
  try {
    const { hostname } = new URL(origin);
    return hostname === 'localhost';
  } catch {
    return false;
  }
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });

  const logger = await app.resolve(AppLoggerService);
  logger.setContext('Bootstrap');
  app.useLogger(logger);

  if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }

  const uploadRel = process.env.UPLOAD_DIR || 'uploads';
  const uploadAbs = path.resolve(process.cwd(), uploadRel);
  app.use('/uploads', express.static(uploadAbs, { index: false }));
  logger.log(`Serving uploaded files from ${uploadAbs} at /uploads`);

  const rawCorsOrigins = process.env.CORS_ORIGINS;
  const allowedOrigins = rawCorsOrigins
    ? rawCorsOrigins
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
    : [];

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin) {
        return callback(null, true);
      }

      if (allowedOrigins.includes(origin) || isLocalhostOrigin(origin)) {
        return callback(null, true);
      }

      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'Origin'],
  });

  if (allowedOrigins.length) {
    logger.log(
      `CORS enabled for origins: ${allowedOrigins.join(', ')} + localhost:*`,
    );
  } else {
    logger.warn('CORS enabled for localhost:* only (no CORS_ORIGINS set)');
  }

  app.setGlobalPrefix('api', {
    exclude: ['health', 'docs', 'docs-json', 'docs-yaml'],
  });

  app.useGlobalPipes(
    new I18nValidationPipe({
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
      whitelist: true,
      forbidNonWhitelisted: false,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle('Nest API Base')
    .setDescription('OpenAPI documentation for nest-api-base')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('docs', app, document, {
    jsonDocumentUrl: '/docs-json',
    yamlDocumentUrl: '/docs-yaml',
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'none',
      filter: true,
      showRequestDuration: true,
      syntaxHighlight: {
        activate: true,
        theme: 'monokai',
      },
    },
    customSiteTitle: 'Nest API Base Docs',
    customCss: `
      .topbar-wrapper a { content: url(''); }
      .swagger-ui .topbar { background-color: #1a365d; }
      .download-url-wrapper { display: flex !important; }
    `,
  });

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
