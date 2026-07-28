import { plainToInstance } from 'class-transformer';
import {
  IsBooleanString,
  IsNotEmpty,
  IsOptional,
  IsString,
  validateSync,
} from 'class-validator';

/**
 * Boot-time env schema. Missing required vars fail fast before Nest listens.
 * Returns the original `config` object so unrelated env keys stay available.
 */
class EnvironmentVariables {
  @IsString()
  @IsNotEmpty()
  DATABASE_URL!: string;

  @IsString()
  @IsNotEmpty()
  JWT_SECRET!: string;

  @IsOptional()
  @IsString()
  JWT_EXPIRES_IN?: string;

  @IsOptional()
  @IsString()
  REFRESH_TOKEN_EXPIRY_DAYS?: string;

  @IsOptional()
  @IsString()
  REFRESH_TOKEN_EXPIRES_IN?: string;

  @IsOptional()
  @IsBooleanString()
  INSTANT_SESSION_REVOKE?: string;

  @IsOptional()
  @IsBooleanString()
  SINGLE_DEVICE_LOGIN?: string;

  @IsOptional()
  @IsString()
  PORT?: string;

  @IsOptional()
  @IsString()
  NODE_ENV?: string;

  @IsOptional()
  @IsString()
  CORS_ORIGINS?: string;

  @IsOptional()
  @IsString()
  SWAGGER_USER?: string;

  @IsOptional()
  @IsString()
  SWAGGER_PASSWORD?: string;

  @IsOptional()
  @IsBooleanString()
  LOG_TO_FILE?: string;
}

export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validated, {
    skipMissingProperties: true,
    whitelist: false,
    forbidNonWhitelisted: false,
  });

  // Only enforce required fields explicitly (skipMissingProperties skips optionals,
  // but also skips missing required — so check those manually).
  const requiredErrors: string[] = [];
  if (!config.DATABASE_URL || String(config.DATABASE_URL).trim() === '') {
    requiredErrors.push('  - DATABASE_URL: must be a non-empty string');
  }
  if (!config.JWT_SECRET || String(config.JWT_SECRET).trim() === '') {
    requiredErrors.push('  - JWT_SECRET: must be a non-empty string');
  }

  const constraintErrors = errors
    .filter((e) => e.constraints)
    .map((e) => {
      const constraints = Object.values(e.constraints!).join(', ');
      return `  - ${e.property}: ${constraints}`;
    });

  const all = [...requiredErrors, ...constraintErrors];
  if (all.length > 0) {
    throw new Error(`Environment validation failed:\n${all.join('\n')}`);
  }

  return config;
}
