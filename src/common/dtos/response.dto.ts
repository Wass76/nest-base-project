import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ApiResponseDto<T = unknown> {
  @ApiProperty({ description: 'Request success status', example: true })
  success: boolean;

  @ApiPropertyOptional({ description: 'Response data' })
  data?: T;

  @ApiPropertyOptional({
    description: 'Response message',
    example: 'Operation completed successfully',
  })
  message?: string;

  @ApiPropertyOptional({
    description: 'Field-specific validation errors',
    example: { email: ['Email is required', 'Email must be valid'] },
  })
  errors?: Record<string, string[]>;

  @ApiProperty({
    description: 'Response timestamp',
    example: '2025-11-24T10:30:00.000Z',
  })
  timestamp: string;

  @ApiPropertyOptional({ description: 'HTTP status code', example: 200 })
  statusCode?: number;

  @ApiPropertyOptional({
    description: 'Request path',
    example: '/api/resource',
  })
  path?: string;

  constructor(
    success: boolean,
    data?: T,
    message?: string,
    errors?: Record<string, string[]>,
    statusCode?: number,
    path?: string,
  ) {
    this.success = success;
    this.data = data;
    this.message = message;
    this.errors = errors;
    this.timestamp = new Date().toISOString();
    this.statusCode = statusCode;
    this.path = path;
  }

  static success<T>(data: T, message?: string): ApiResponseDto<T> {
    return new ApiResponseDto(true, data, message);
  }

  static error(
    message: string,
    errors?: Record<string, string[]>,
    statusCode?: number,
    path?: string,
  ): ApiResponseDto {
    return new ApiResponseDto(
      false,
      undefined,
      message,
      errors,
      statusCode,
      path,
    );
  }
}
