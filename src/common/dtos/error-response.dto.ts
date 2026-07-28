import { ApiProperty } from '@nestjs/swagger';
import { ApiResponseDto } from './response.dto';

// Base Error Response DTO
export class ErrorResponseDto extends ApiResponseDto<null> {
  @ApiProperty({
    description: 'Request success status',
    example: false,
  })
  declare success: boolean;

  @ApiProperty({
    description: 'Error message',
    example: 'An error occurred',
  })
  declare message: string;

  @ApiProperty({
    description: 'Response timestamp',
    example: '2025-11-24T10:30:00.000Z',
  })
  declare timestamp: string;

  @ApiProperty({
    description: 'HTTP status code',
    example: 400,
  })
  declare statusCode: number;

  @ApiProperty({
    description: 'Request path',
    example: '/api/endpoint',
  })
  declare path: string;
}

// Validation Error Response
export class ValidationErrorDto extends ErrorResponseDto {
  @ApiProperty({
    description: 'Error message',
    example: 'Validation failed',
  })
  declare message: string;

  @ApiProperty({
    description: 'Field-specific validation errors',
    example: {
      fieldName: ['Field is required', 'Field must be valid'],
    },
  })
  declare errors?: Record<string, string[]>;

  @ApiProperty({
    description: 'HTTP status code',
    example: 400,
  })
  declare statusCode: number;
}

// Unauthorized Error Response
export class UnauthorizedErrorDto extends ErrorResponseDto {
  @ApiProperty({
    description: 'Error message',
    example: 'Unauthorized - Invalid or missing token',
  })
  declare message: string;

  @ApiProperty({
    description: 'HTTP status code',
    example: 401,
  })
  declare statusCode: number;
}

// Forbidden Error Response
export class ForbiddenErrorDto extends ErrorResponseDto {
  @ApiProperty({
    description: 'Error message',
    example: 'Forbidden - Insufficient permissions or no subscription access',
  })
  declare message: string;

  @ApiProperty({
    description: 'HTTP status code',
    example: 403,
  })
  declare statusCode: number;
}

// Not Found Error Response
export class NotFoundErrorDto extends ErrorResponseDto {
  @ApiProperty({
    description: 'Error message',
    example: 'Resource not found',
  })
  declare message: string;

  @ApiProperty({
    description: 'HTTP status code',
    example: 404,
  })
  declare statusCode: number;
}

// Bad Request Error Response
export class BadRequestErrorDto extends ErrorResponseDto {
  @ApiProperty({
    description: 'Error message',
    example: 'Bad request - Invalid input data',
  })
  declare message: string;

  @ApiProperty({
    description: 'HTTP status code',
    example: 400,
  })
  declare statusCode: number;
}

/** 409 — duplicate action, state conflict, or business rule violation */
export class ConflictErrorDto extends ErrorResponseDto {
  @ApiProperty({
    description: 'Error message',
    example: 'Resource is in a conflicting state (e.g. already submitted, max attempts reached)',
  })
  declare message: string;

  @ApiProperty({ description: 'HTTP status code', example: 409 })
  declare statusCode: number;
}

/** 429 — global or route-specific rate limiting */
export class TooManyRequestsErrorDto extends ErrorResponseDto {
  @ApiProperty({
    description: 'Error message',
    example: 'Too many requests — please retry after a short delay',
  })
  declare message: string;

  @ApiProperty({ description: 'HTTP status code', example: 429 })
  declare statusCode: number;
}

