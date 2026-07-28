/**
 * Shared helpers for building Prisma filter fragments from admin list query params
 * (numeric ranges, date ranges, localized JSON name search). Postgres-specific:
 * relies on JSON `path` + `string_contains` and inclusive range operators.
 */

/**
 * Builds an OR filter matching a localized JSON `name` field ({ en, ar }) against a
 * substring. Returns a fragment shaped `{ OR: [...] }` usable on any model with a
 * JSON `name` column (Country, SubscriptionPackage, Course, Certificate, ...).
 *
 * Note: Postgres `string_contains` on JSON is case-sensitive.
 */
export function buildJsonNameContains(value: string): { OR: unknown[] } {
  const v = value.trim();
  return {
    OR: [
      { name: { path: ['en'], string_contains: v } },
      { name: { path: ['ar'], string_contains: v } },
    ],
  };
}

/** Inclusive numeric range filter; returns undefined when neither bound is set. */
export function buildNumberRange(
  min?: number,
  max?: number,
): { gte?: number; lte?: number } | undefined {
  if (min === undefined && max === undefined) return undefined;
  return {
    ...(min !== undefined ? { gte: min } : {}),
    ...(max !== undefined ? { lte: max } : {}),
  };
}

/** Date-only (YYYY-MM-DD) → end of that day (UTC) so the whole day is covered. */
export function endOfDayIfDateOnly(value: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T23:59:59.999Z`);
  }
  return new Date(value);
}

/** Inclusive date range filter; `to` expands a date-only value to end of day. */
export function buildDateRange(
  from?: string,
  to?: string,
): { gte?: Date; lte?: Date } | undefined {
  if (!from && !to) return undefined;
  return {
    ...(from ? { gte: new Date(from) } : {}),
    ...(to ? { lte: endOfDayIfDateOnly(to) } : {}),
  };
}
