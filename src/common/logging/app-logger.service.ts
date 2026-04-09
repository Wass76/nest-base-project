import {
  Injectable,
  LoggerService,
  Scope,
  Inject,
  Optional,
} from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import * as winston from 'winston';
import 'winston-daily-rotate-file';

@Injectable({ scope: Scope.TRANSIENT })
export class AppLoggerService implements LoggerService {
  private context: string = 'Application';
  private readonly winstonLogger: winston.Logger;

  constructor(
    @Optional() @Inject(ClsService) private readonly cls?: ClsService,
  ) {
    const isProduction = process.env.NODE_ENV === 'production';

    const consoleFormat = winston.format.combine(
      winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      winston.format.colorize({ all: true }),
      winston.format.printf(
        ({ timestamp, level, message, context, requestId, ...meta }) => {
          const reqIdStr = requestId ? `[${requestId}] ` : '';
          const contextStr = context ? `[${context}] ` : '';
          const metaStr = Object.keys(meta).length
            ? ` ${JSON.stringify(meta)}`
            : '';
          return `${timestamp} ${level} ${reqIdStr}${contextStr}${message}${metaStr}`;
        },
      ),
    );

    const fileFormat = winston.format.combine(
      winston.format.timestamp(),
      winston.format.errors({ stack: true }),
      winston.format.json(),
    );

    const transports: winston.transport[] = [];

    transports.push(
      new winston.transports.Console({
        format: isProduction ? fileFormat : consoleFormat,
        level: isProduction ? 'info' : 'debug',
      }),
    );

    if (isProduction || process.env.LOG_TO_FILE === 'true') {
      transports.push(
        new winston.transports.DailyRotateFile({
          filename: 'logs/app-%DATE%.log',
          datePattern: 'YYYY-MM-DD',
          zippedArchive: true,
          maxSize: '20m',
          maxFiles: '30d',
          format: fileFormat,
          level: 'info',
        }),
      );

      transports.push(
        new winston.transports.DailyRotateFile({
          filename: 'logs/error-%DATE%.log',
          datePattern: 'YYYY-MM-DD',
          zippedArchive: true,
          maxSize: '20m',
          maxFiles: '30d',
          format: fileFormat,
          level: 'error',
        }),
      );
    }

    this.winstonLogger = winston.createLogger({
      level: isProduction ? 'info' : 'debug',
      transports,
    });
  }

  private getRequestId(): string | undefined {
    try {
      return this.cls?.get('requestId');
    } catch {
      return undefined;
    }
  }

  private getBaseMeta(): Record<string, any> {
    return {
      context: this.context,
      requestId: this.getRequestId(),
    };
  }

  setContext(context: string) {
    this.context = context;
  }

  log(message: string, data?: any) {
    this.winstonLogger.info(message, {
      ...this.getBaseMeta(),
      ...(data && typeof data === 'object' ? data : { data }),
    });
  }

  error(message: string, trace?: string, context?: string) {
    this.winstonLogger.error(message, {
      ...this.getBaseMeta(),
      context: context || this.context,
      stack: trace,
    });
  }

  warn(message: string, data?: any) {
    this.winstonLogger.warn(message, {
      ...this.getBaseMeta(),
      ...(data && typeof data === 'object' ? data : { data }),
    });
  }

  debug(message: string, data?: any) {
    this.winstonLogger.debug(message, {
      ...this.getBaseMeta(),
      ...(data && typeof data === 'object' ? data : { data }),
    });
  }

  verbose(message: string, data?: any) {
    this.winstonLogger.verbose(message, {
      ...this.getBaseMeta(),
      ...(data && typeof data === 'object' ? data : { data }),
    });
  }

  logRequest(
    method: string,
    url: string,
    data?: {
      body?: any;
      query?: any;
      params?: any;
      ip?: string;
      userAgent?: string;
    },
  ) {
    this.winstonLogger.info(`→ ${method} ${url}`, {
      ...this.getBaseMeta(),
      type: 'http_request',
      method,
      url,
      ...data,
    });
  }

  logResponse(
    method: string,
    url: string,
    statusCode: number,
    duration: number,
  ) {
    const level =
      statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info';
    this.winstonLogger.log(
      level,
      `← ${method} ${url} ${statusCode} ${duration}ms`,
      {
        ...this.getBaseMeta(),
        type: 'http_response',
        method,
        url,
        statusCode,
        duration,
      },
    );
  }

  logServiceCall(method: string, params?: any) {
    this.winstonLogger.debug(`Service: ${method}`, {
      ...this.getBaseMeta(),
      type: 'service_call',
      method,
      params,
    });
  }

  logServiceResult(method: string, duration: number, result?: any) {
    this.winstonLogger.debug(`Service completed: ${method} (${duration}ms)`, {
      ...this.getBaseMeta(),
      type: 'service_result',
      method,
      duration,
    });
  }

  logException(
    error: Error,
    context?: string,
    additionalData?: Record<string, any>,
  ) {
    this.winstonLogger.error(`Exception: ${error.message}`, {
      ...this.getBaseMeta(),
      context: context || this.context,
      type: 'exception',
      errorName: error.name,
      stack: error.stack,
      ...additionalData,
    });
  }

  logQuery(query: string, params?: any, duration?: number) {
    this.winstonLogger.debug(`Database query (${duration}ms)`, {
      ...this.getBaseMeta(),
      type: 'database_query',
      query,
      params,
      duration,
    });
  }
}
