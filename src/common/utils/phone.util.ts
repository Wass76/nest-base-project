/**
 * Normalizes a contact number to canonical E.164 form for storage and lookup.
 * Prevents duplicate users when the same number is entered with/without a leading zero
 * after the country code (e.g. +9630933693310 vs +963933693310).
 *
 * - Trims whitespace.
 * - Ensures leading +.
 * - Strips a single leading 0 in the national part (after country code), which is
 *   invalid in E.164 but often entered by users (e.g. Syria +963 0 933693310).
 */
export function normalizeContactNumberToE164(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  const withPlus = trimmed.startsWith('+') ? trimmed : `+${trimmed}`;
  const digitsOnly = withPlus.replace(/\D/g, '');
  if (digitsOnly.length < 2) return withPlus;
  // E.164: + then 1–15 digits. Country code is 1–3 digits; after that, a leading 0 is often a trunk prefix to strip.
  const match = withPlus.match(/^\+([1-9]\d{0,2})0(\d+)$/);
  if (match) return `+${match[1]}${match[2]}`;
  return withPlus;
}
