import { Type, Transform } from 'class-transformer';

/**
 * Safe boolean query/param transform for use with `enableImplicitConversion`.
 *
 * Without `@Type(() => String)` first, class-transformer coerces the query
 * string `'false'` to boolean `true` (non-empty string → true).
 *
 * @example
 * ```ts
 * @IsOptional()
 * @TransformBooleanQuery()
 * @IsBoolean()
 * includeDeleted?: boolean;
 * ```
 */
export function TransformBooleanQuery(): PropertyDecorator {
  return (target, propertyKey) => {
    Type(() => String)(target, propertyKey);
    Transform(({ value }) =>
      value === 'true' ? true : value === 'false' ? false : undefined,
    )(target, propertyKey);
  };
}
