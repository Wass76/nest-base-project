/**
 * Canonicalizes an email address for consistent storage and lookup.
 *
 * Trims surrounding whitespace and lowercases, so the same address entered with
 * different casing (e.g. `John@x.com` vs `john@x.com`) resolves to a single
 * identity across login, signup, password reset and activation flows.
 *
 * The domain part of an email is case-insensitive per RFC 5321, and while the
 * local part is technically case-sensitive, every real-world provider treats it
 * case-insensitively — so the platform stores one canonical lowercase form.
 */
export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}
