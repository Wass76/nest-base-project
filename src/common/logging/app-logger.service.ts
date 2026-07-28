import { Injectable, LoggerService, Scope, Inject, Optional } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';
import * as fs from 'fs';
import * as path from 'path';
import * as winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';

/**
 * Application Logger Service
 * Uses Winston for structured logging with file rotation
 * Automatically attaches request ID from CLS context to all log messages
 */
@Injectable({ scope: Scope.TRANSIENT })
export class AppLoggerService implements LoggerService {
  private context: string = 'Application';
  private readonly winstonLogger: winston.Logger;

  // Shared singleton: built once for the whole process so that file transports
  // (DailyRotateFile) own a single set of streams/rotation state. Otherwise
  // every transient instance opens its own handles and they race on rotation.
  private static sharedWinstonLogger: winston.Logger | null = null;

  constructor(
    @Optional() @Inject(ClsService) private readonly cls?: ClsService,
  ) {
    this.winstonLogger = AppLoggerService.getOrCreateWinstonLogger();
  }

  private static getOrCreateWinstonLogger(): winston.Logger {
    if (AppLoggerService.sharedWinstonLogger) {
      return AppLoggerService.sharedWinstonLogger;
    }

    const isProduction = process.env.NODE_ENV === 'production';

    const consoleFormat = winston.format.combine(
      winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      winston.format.colorize({ all: true }),
      winston.format.printf(({ timestamp, level, message, context, requestId, ...meta }) => {
        const reqIdStr = requestId ? `[${requestId}] ` : '';
        const contextStr = context ? `[${context}] ` : '';
        const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
        return `${timestamp} ${level} ${reqIdStr}${contextStr}${message}${metaStr}`;
      }),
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
      // Resolve an ABSOLUTE logs directory and guarantee it exists. The previous
      // relative `'logs/app-%DATE%.log'` resolved against process.cwd(); if the
      // dir was missing (e.g. not created in the image, only by a bind mount)
      // rotation could fail. Keep this in sync with LogsController's logsDirectory.
      const logsDirectory = path.resolve(process.cwd(), 'logs');
      try {
        fs.mkdirSync(logsDirectory, { recursive: true });
      } catch (err) {
        // Surface, but don't crash bootstrap over a logging-dir issue.
        // eslint-disable-next-line no-console
        console.error(`[AppLogger] Failed to create logs directory ${logsDirectory}:`, err);
      }

      const appRotate = new DailyRotateFile({
        // Absolute path so rotation never depends on the current working dir.
        filename: path.join(logsDirectory, 'app-%DATE%.log'),
        // Stable audit file so rotation state can't get wedged across restarts.
        auditFile: path.join(logsDirectory, '.app-audit.json'),
        datePattern: 'YYYY-MM-DD',
        // zippedArchive disabled: gzip-on-rotation over a Docker bind mount is the
        // fragile step that silently tears down the write stream. Compress
        // out-of-band (host logrotate/cron) if archival compression is needed.
        zippedArchive: false,
        maxSize: '20m',
        maxFiles: '30d',
        format: fileFormat,
        level: 'info',
      });

      const errorRotate = new DailyRotateFile({
        filename: path.join(logsDirectory, 'error-%DATE%.log'),
        auditFile: path.join(logsDirectory, '.error-audit.json'),
        datePattern: 'YYYY-MM-DD',
        zippedArchive: false,
        maxSize: '20m',
        maxFiles: '30d',
        format: fileFormat,
        level: 'error',
      });

      // CRITICAL: without these listeners a rotation/IO error (ENOSPC, a failed
      // rename on a bind mount, a wedged audit file) tears down the transport's
      // stream SILENTLY — the classic "logs stopped after a day, no error" bug.
      // Route transport lifecycle events to the console so they are never silent.
      for (const [name, transport] of [
        ['app', appRotate],
        ['error', errorRotate],
      ] as const) {
        transport.on('error', (err) => {
          // eslint-disable-next-line no-console
          console.error(`[AppLogger] ${name} file transport error:`, err);
        });
        transport.on('rotate', (oldFile, newFile) => {
          // eslint-disable-next-line no-console
          console.log(`[AppLogger] ${name} log rotated: ${oldFile} -> ${newFile}`);
        });
        transport.on('new', (newFile) => {
          // eslint-disable-next-line no-console
          console.log(`[AppLogger] ${name} log file opened: ${newFile}`);
        });
      }

      transports.push(appRotate, errorRotate);
    }

    AppLoggerService.sharedWinstonLogger = winston.createLogger({
      level: isProduction ? 'info' : 'debug',
      transports,
    });

    return AppLoggerService.sharedWinstonLogger;
  }

  /**
   * Get request ID from CLS context
   */
  private getRequestId(): string | undefined {
    try {
      return this.cls?.get('requestId');
    } catch {
      return undefined;
    }
  }

  /**
   * Get base metadata for all log messages
   */
  private getBaseMeta(): Record<string, any> {
    return {
      context: this.context,
      requestId: this.getRequestId(),
    };
  }

  setContext(context: string) {
    this.context = context;
  }

  /**
   * Log message (info level)
   */
  log(message: string, data?: any) {
    this.winstonLogger.info(message, {
      ...this.getBaseMeta(),
      ...(data && typeof data === 'object' ? data : { data }),
    });
  }

  /**
   * Log error with optional trace
   */
  error(message: string, trace?: string, context?: string) {
    this.winstonLogger.error(message, {
      ...this.getBaseMeta(),
      context: context || this.context,
      stack: trace,
    });
  }

  /**
   * Log warning with optional data
   */
  warn(message: string, data?: any) {
    this.winstonLogger.warn(message, {
      ...this.getBaseMeta(),
      ...(data && typeof data === 'object' ? data : { data }),
    });
  }

  /**
   * Log debug message with optional data
   */
  debug(message: string, data?: any) {
    this.winstonLogger.debug(message, {
      ...this.getBaseMeta(),
      ...(data && typeof data === 'object' ? data : { data }),
    });
  }

  /**
   * Log verbose message with optional data
   */
  verbose(message: string, data?: any) {
    this.winstonLogger.verbose(message, {
      ...this.getBaseMeta(),
      ...(data && typeof data === 'object' ? data : { data }),
    });
  }

  /**
   * Log HTTP request
   */
  logRequest(
    method: string,
    url: string,
    data?: { body?: any; query?: any; params?: any; ip?: string; userAgent?: string },
  ) {
    this.winstonLogger.info(`→ ${method} ${url}`, {
      ...this.getBaseMeta(),
      type: 'http_request',
      method,
      url,
      ...data,
    });
  }

  /**
   * Log HTTP response
   */
  logResponse(
    method: string,
    url: string,
    statusCode: number,
    duration: number,
  ) {
    const level = statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info';
    this.winstonLogger.log(level, `← ${method} ${url} ${statusCode} ${duration}ms`, {
      ...this.getBaseMeta(),
      type: 'http_response',
      method,
      url,
      statusCode,
      duration,
    });
  }

  /**
   * Log service method call
   */
  logServiceCall(method: string, params?: any) {
    this.winstonLogger.debug(`Service: ${method}`, {
      ...this.getBaseMeta(),
      type: 'service_call',
      method,
      params,
    });
  }

  /**
   * Log service method result
   */
  logServiceResult(method: string, duration: number, result?: any) {
    this.winstonLogger.debug(`Service completed: ${method} (${duration}ms)`, {
      ...this.getBaseMeta(),
      type: 'service_result',
      method,
      duration,
    });
  }

  /**
   * Log exception with full context
   */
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

  /**
   * Log database query
   */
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
