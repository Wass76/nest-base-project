import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable, throwError } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { AppLoggerService } from '../logging/app-logger.service';
import { Request, Response } from 'express';

/**
 * Logging Interceptor (AOP)
 * Automatically logs all HTTP requests and responses
 * Uses Aspect-Oriented Programming pattern via NestJS Interceptors
 */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: AppLoggerService) {
    this.logger.setContext('HTTP');
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest<Request>();
    const response = httpContext.getResponse<Response>();

    const { method, url, body, query, params, ip, headers } = request;
    const userAgent = headers['user-agent'] || '';
    const startTime = Date.now();

    // Log incoming request
    this.logger.logRequest(method, url, {
      body: this.sanitizeBody(body),
      query,
      params,
      ip,
      userAgent,
    });

    return next.handle().pipe(
      tap(() => {
        // Log successful response
        const duration = Date.now() - startTime;
        this.logger.logResponse(method, url, response.statusCode, duration);
      }),
      catchError((error) => {
        // Log error response (but don't duplicate exception logging - AllExceptionsFilter handles that)
        const duration = Date.now() - startTime;
        this.logger.logResponse(method, url, error.status || 500, duration);
        return throwError(() => error);
      }),
    );
  }

  /**
   * Sanitize request body to remove sensitive data
   */
  private sanitizeBody(body: any): any {
    if (!body) return body;

    const sanitized = { ...body };
    const sensitiveFields = [
      'password',
      'token',
      'secret',
      'apiKey',
      'authorization',
      'creditCard',
      'cvv',
    ];

    for (const field of sensitiveFields) {
      if (sanitized[field]) {
        sanitized[field] = '***REDACTED***';
      }
    }

    return sanitized;
  }
}
