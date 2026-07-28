import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Inject,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { I18nContext, I18nValidationException } from 'nestjs-i18n';
import { ApiResponseDto } from '../dtos/response.dto';
import { ForeignKeyConstraintException } from '../exceptions/foreign-key-constraint.exception';
import { AppLoggerService } from '../logging/app-logger.service';

interface I18nException {
  i18nKey?: string;
  i18nArgs?: Record<string, any>;
}

function hasI18nMeta(exception: unknown): exception is I18nException {
  return (
    typeof exception === 'object' &&
    exception !== null &&
    'i18nKey' in exception &&
    typeof (exception as any).i18nKey === 'string'
  );
}

function isPrismaError(exception: unknown): exception is {
  code: string;
  message: string;
  meta?: unknown;
} {
  return (
    typeof exception === 'object' &&
    exception !== null &&
    'code' in exception &&
    'message' in exception &&
    typeof (exception as { code: unknown }).code === 'string' &&
    typeof (exception as { message: unknown }).message === 'string' &&
    (exception as { code: string }).code.startsWith('P')
  );
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(
    @Inject(AppLoggerService) private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext('ExceptionFilter');
  }

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal server error';
    let errors: Record<string, string[]> | undefined;
    let i18nArgs: Record<string, any> | undefined;
    let errorType = 'UnknownError';
    let internalDiagnostic: string | undefined;

    if (isPrismaError(exception)) {
      errorType = 'PrismaError';
      if (exception.code === 'P2003') {
        const foreignKeyField = this.extractForeignKeyField(exception.meta);
        const referencedEntity = this.extractReferencedEntity(
          exception.message,
          foreignKeyField,
        );
        const fkException = new ForeignKeyConstraintException(
          referencedEntity,
          foreignKeyField,
        );
        status = fkException.getStatus();
        message = this.translateMessage(
          fkException.i18nKey,
          fkException.i18nArgs,
          fkException.message,
        );
      } else if (exception.code === 'P2002') {
        status = HttpStatus.CONFLICT;
        const meta = exception.meta as { target?: unknown; modelName?: unknown } | undefined;
        const target = meta?.target;
        const targetFields = Array.isArray(target)
          ? (target as unknown[]).map(String)
          : typeof target === 'string'
            ? [target]
            : [];
        const isGeneratedIdConflict = targetFields.length === 1 && targetFields[0] === 'id';
        const modelName = typeof meta?.modelName === 'string'
          ? this.formatEntityName(meta.modelName)
          : 'record';
        const fieldsLabel = targetFields.length > 0
          ? targetFields.map((field) => this.formatFieldLabel(field)).join(', ')
          : null;
        message = isGeneratedIdConflict
          ? this.translateMessage(
              'exception.PRISMA_CREATE_CONFLICT',
              undefined,
              'Could not create the record. Please try again or contact support.',
            )
          : fieldsLabel
          ? this.translateMessage(
              'exception.PRISMA_UNIQUE_WITH_FIELDS',
              { fields: fieldsLabel },
              `A record with this value already exists for: ${fieldsLabel}`,
            )
          : this.translateMessage(
              'exception.PRISMA_UNIQUE',
              undefined,
              'A record with this value already exists',
            );
        internalDiagnostic = isGeneratedIdConflict
          ? `Generated ID conflict for ${modelName}: database sequence is out of sync. Prisma target: ${targetFields.join(', ')}`
          : undefined;
        errors = isGeneratedIdConflict
          ? undefined
          : targetFields.length > 0
          ? Object.fromEntries(
              targetFields.map((field) => [
                field,
                [`${this.formatFieldLabel(field)} already exists`],
              ]),
            )
          : undefined;
        errorType = 'UniqueConstraintError';
      } else if (exception.code === 'P2025') {
        status = HttpStatus.NOT_FOUND;
        message = this.translateMessage(
          'exception.PRISMA_NOT_FOUND',
          undefined,
          'Record not found',
        );
        errorType = 'RecordNotFoundError';
      } else {
        status = HttpStatus.INTERNAL_SERVER_ERROR;
        message = this.translateMessage(
          'exception.PRISMA_DATABASE',
          undefined,
          'A database error occurred. Please try again.',
        );
        internalDiagnostic = `${exception.code}: ${exception.message}`;
      }

      this.logger.logException(
        new Error(message),
        'PrismaError',
        {
          prismaCode: exception.code,
          prismaMeta: exception.meta,
          internalDiagnostic,
          method: request.method,
          url: request.url,
          userId: (request as any).user?.id,
        },
      );
    } else if (exception instanceof I18nValidationException) {
      errorType = 'ValidationError';
      status = exception.getStatus();
      const validationErrors = exception.errors;
      errors = {};
      for (const e of validationErrors) {
        const prop = e.property;
        const messages = e.constraints
          ? Object.values(e.constraints) as string[]
          : ['Invalid value'];
        errors[prop] = messages;
      }
      message = this.translateMessage(
        'exception.VALIDATION_FAILED',
        undefined,
        'Validation failed',
      );

      this.logger.warn(
        `HTTP ${status}: ${message} [${request.method} ${request.url}]`,
        { errorType, statusCode: status, userId: (request as any).user?.id },
      );
    } else if (exception instanceof HttpException) {
      errorType = exception.constructor.name;
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (
        typeof exceptionResponse === 'object' &&
        exceptionResponse !== null
      ) {
        const responseObj = exceptionResponse as {
          message?: string | string[];
          error?: string;
          errors?: Record<string, string[]>;
          i18nArgs?: Record<string, any>;
        };

        if (Array.isArray(responseObj.message)) {
          message = responseObj.message[0] || message;
          errors = this.parseValidationErrors(responseObj.message);
        } else {
          message = responseObj.message || responseObj.error || message;
          errors = responseObj.errors;
        }

        i18nArgs = responseObj.i18nArgs;
      }

      if (hasI18nMeta(exception)) {
        message = this.translateMessage(
          exception.i18nKey!,
          exception.i18nArgs,
          message,
        );
      } else {
        message = this.translateMessage(message, i18nArgs, message);
      }

      if (errors) {
        errors = this.translateErrors(errors);
      }

      if (status >= 500) {
        this.logger.logException(exception, errorType, {
          method: request.method,
          url: request.url,
          statusCode: status,
          userId: (request as any).user?.id,
          body: this.sanitizeBody(request.body),
        });
      } else if (status >= 400) {
        this.logger.warn(
          `HTTP ${status}: ${message} [${request.method} ${request.url}]`,
          {
            errorType,
            statusCode: status,
            userId: (request as any).user?.id,
          },
        );
      }
    } else if (exception instanceof Error) {
      errorType = exception.constructor.name;
      const isPrismaValidationError =
        errorType === 'PrismaClientValidationError' ||
        errorType === 'PrismaClientUnknownRequestError' ||
        errorType === 'PrismaClientInitializationError' ||
        errorType === 'PrismaClientRustPanicError';

      if (isPrismaValidationError) {
        status = HttpStatus.INTERNAL_SERVER_ERROR;
        message = this.translateMessage(
          'exception.PRISMA_DATABASE',
          undefined,
          'A database error occurred. Please try again.',
        );
        internalDiagnostic = `${errorType}: ${exception.message}`;
      } else {
        message = exception.message;
      }

      this.logger.logException(exception, errorType, {
        method: request.method,
        url: request.url,
        userId: (request as any).user?.id,
        body: this.sanitizeBody(request.body),
        query: request.query,
        params: request.params,
        internalDiagnostic,
      });
    } else {
      this.logger.error(
        `Unknown exception type: ${typeof exception}`,
        JSON.stringify(exception),
        'ExceptionFilter',
      );
    }

    const apiResponse = ApiResponseDto.error(message, errors, status, request.url);

    response.status(status).json(apiResponse);
  }

  private translateMessage(
    key: string | undefined,
    args?: Record<string, any>,
    fallback?: string,
  ): string {
    const i18n = I18nContext.current();
    if (!i18n || !key) return fallback || key || 'Internal server error';

    const translated = i18n.t(key, { args }) as string;
    return translated !== key ? translated : (fallback || key);
  }

  private translateErrors(
    errors: Record<string, string[]>,
  ): Record<string, string[]> {
    const i18n = I18nContext.current();
    if (!i18n) return errors;

    const translated: Record<string, string[]> = {};
    for (const [field, messages] of Object.entries(errors)) {
      translated[field] = messages.map((msg: string) => {
        const t = i18n.t(msg) as string;
        return t !== msg ? t : msg;
      });
    }
    return translated;
  }

  private extractForeignKeyField(meta: unknown): string | undefined {
    if (typeof meta === 'object' && meta !== null) {
      const metaObj = meta as Record<string, any>;
      if (metaObj.field_name) {
        return metaObj.field_name as string;
      }
    }
    return undefined;
  }

  private extractReferencedEntity(
    message: string,
    fieldName?: string,
  ): string {
    const constraintMatch = message.match(/`\w+_(\w+Id)_fkey`/);
    if (constraintMatch && constraintMatch[1]) {
      const fieldRef = constraintMatch[1];
      const entityFromField = fieldRef.replace(/Id$/, '');
      return this.formatEntityName(entityFromField);
    }

    if (fieldName) {
      const entityFromField = fieldName.replace(/Id$/, '');
      return this.formatEntityName(entityFromField);
    }

    return 'Related entity';
  }

  private formatEntityName(name: string): string {
    const withSpaces = name.replace(/([a-z])([A-Z])/g, '$1 $2');
    return withSpaces.replace(/^./, (str) => str.toUpperCase()).trim();
  }

  private formatFieldLabel(field: string): string {
    return field
      .replace(/^.*\./, '')
      .replace(/_/g, ' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  private parseValidationErrors(messages: string[]): Record<string, string[]> {
    const errors: Record<string, string[]> = {};
    messages.forEach((msg) => {
      const match = msg.match(/^([a-zA-Z]+): (.+)$/);
      if (match) {
        const [, field, error] = match;
        if (!errors[field]) {
          errors[field] = [];
        }
        errors[field].push(error);
      } else {
        if (!errors['general']) {
          errors['general'] = [];
        }
        errors['general'].push(msg);
      }
    });
    return errors;
  }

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
