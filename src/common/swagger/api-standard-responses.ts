import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import {
  ValidationErrorDto,
  UnauthorizedErrorDto,
  ForbiddenErrorDto,
  NotFoundErrorDto,
  ConflictErrorDto,
  TooManyRequestsErrorDto,
  BadRequestErrorDto,
} from '../dtos/error-response.dto';

/**
 * Standard error envelope for JWT-protected routes (students and admins).
 * Matches Nest HttpException filter: { success, message, errors?, statusCode, path, timestamp }.
 */
export function ApiStandardJwtErrors(options?: {
  /** Include 403 (subscription / permission / ownership) */
  include403?: boolean;
  /** Include 404 */
  include404?: boolean;
  /** Include 409 conflict */
  include409?: boolean;
  /** Skip 429 (e.g. when @SkipThrottle() is on the handler) */
  skip429?: boolean;
}): MethodDecorator {
  const {
    include403 = true,
    include404 = true,
    include409 = false,
    skip429 = false,
  } = options ?? {};

  const decorators: MethodDecorator[] = [
    ApiResponse({
      status: 400,
      description:
        'Validation failed (class-validator) or BadRequestException — check `errors` for field messages',
      type: ValidationErrorDto,
    }),
    ApiResponse({
      status: 401,
      description: 'Unauthorized — missing, expired, or invalid Bearer token',
      type: UnauthorizedErrorDto,
    }),
  ];

  if (include403) {
    decorators.push(
      ApiResponse({
        status: 403,
        description:
          'Forbidden — PermissionGuard denied, SubscriptionGuard denied, ownership check failed, or feature not in package',
        type: ForbiddenErrorDto,
      }),
    );
  }

  if (include404) {
    decorators.push(
      ApiResponse({
        status: 404,
        description: 'NotFoundException — resource ID does not exist or is not visible',
        type: NotFoundErrorDto,
      }),
    );
  }

  if (include409) {
    decorators.push(
      ApiResponse({
        status: 409,
        description:
          'ConflictException — e.g. exam already submitted, max attempts exceeded, duplicate operation',
        type: ConflictErrorDto,
      }),
    );
  }

  if (!skip429) {
    decorators.push(
      ApiResponse({
        status: 429,
        description:
          'ThrottlerGuard — global short/medium/long windows exceeded (see app throttler config)',
        type: TooManyRequestsErrorDto,
      }),
    );
  }

  return applyDecorators(...decorators);
}

/** Admin PermissionGuard only — same as JWT errors; 403 = missing USERS_* / EXAMS / etc. permission */
export function ApiStandardAdminErrors(options?: {
  include404?: boolean;
  include409?: boolean;
  skip429?: boolean;
}): MethodDecorator {
  return ApiStandardJwtErrors({
    include403: true,
    include404: options?.include404 ?? true,
    include409: options?.include409 ?? false,
    skip429: options?.skip429 ?? false,
  });
}

export function ApiConflictResponse(description?: string) {
  return ApiResponse({
    status: 409,
    description:
      description ??
      'Conflict — resource state does not allow this operation',
    type: ConflictErrorDto,
  });
}

export function ApiBadRequestBusinessResponse(description?: string) {
  return ApiResponse({
    status: 400,
    description:
      description ??
      'Bad request — business rule failed (may use message only, no field errors)',
    type: BadRequestErrorDto,
  });
}
