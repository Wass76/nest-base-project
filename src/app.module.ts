import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_INTERCEPTOR, APP_FILTER, APP_GUARD } from '@nestjs/core';
import { I18nModule, QueryResolver } from 'nestjs-i18n';
import * as path from 'path';
import { validateEnv } from './config/env.validation';
import { PrismaModule } from './prisma/prisma.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { CommonServicesModule } from './common/services/common-services.module';
import { LoggingModule } from './common/logging/logging.module';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { AppLoggerService } from './common/logging/app-logger.service';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { UsersModule } from './users/users.module';
import { FilesModule } from './files/files.module';
import { AccessControlModule } from './access-control/access-control.module';
import { HealthModule } from './health/health.module';
import { ExportModule } from './common/export/export.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
      validate: validateEnv,
    }),
    EventEmitterModule.forRoot(),
    I18nModule.forRoot({
      fallbackLanguage: 'en',
      loaderOptions: {
        path: path.join(__dirname, '..', 'i18n'),
        watch: true,
      },
      resolvers: [new QueryResolver(['language'])],
    }),
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const getNumber = (key: string, fallback: number) =>
          Number(config.get(key)) || fallback;
        return {
          throttlers: [
            {
              name: 'short',
              ttl: getNumber('THROTTLE_SHORT_TTL', 1000),
              limit: getNumber('THROTTLE_SHORT_LIMIT', 3),
            },
            {
              name: 'medium',
              ttl: getNumber('THROTTLE_MEDIUM_TTL', 10000),
              limit: getNumber('THROTTLE_MEDIUM_LIMIT', 20),
            },
            {
              name: 'long',
              ttl: getNumber('THROTTLE_LONG_TTL', 60000),
              limit: getNumber('THROTTLE_LONG_LIMIT', 100),
            },
          ],
        };
      },
    }),
    LoggingModule,
    PrismaModule,
    CommonServicesModule,
    ExportModule,
    AccessControlModule,
    AuthModule,
    UsersModule,
    FilesModule,
    HealthModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    AppLoggerService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: LoggingInterceptor,
    },
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
  ],
})
export class AppModule {}
