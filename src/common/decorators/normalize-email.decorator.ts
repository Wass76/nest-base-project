import { Transform } from 'class-transformer';
import { normalizeEmail } from '../utils/email.util';

/**
 * DTO property decorator that canonicalizes an email field (trim + lowercase)
 * during transformation, before validation runs. Place it alongside `@IsEmail`
 * so that incoming emails are stored and looked up case-insensitively.
 *
 * Non-string values pass through untouched so `@IsEmail` can reject them.
 */
export function NormalizeEmail(): PropertyDecorator {
  return Transform(({ value }) =>
    typeof value === 'string' ? normalizeEmail(value) : value,
  );
}
