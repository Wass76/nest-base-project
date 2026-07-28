/**
 * Reusable cell mappers for xlsx exports.
 */

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  laquo: '«',
  raquo: '»',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  deg: '°',
  copy: '©',
  reg: '®',
  trade: '™',
};

/** Decode HTML numeric (&#123; / &#x1F;) and common named entities. */
function decodeEntities(text: string): string {
  return text.replace(
    /&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g,
    (m, code: string) => {
      if (code[0] === '#') {
        const cp =
          code[1] === 'x' || code[1] === 'X'
            ? parseInt(code.slice(2), 16)
            : parseInt(code.slice(1), 10);
        return Number.isFinite(cp) && cp > 0 ? String.fromCodePoint(cp) : m;
      }
      return NAMED_ENTITIES[code.toLowerCase()] ?? m;
    },
  );
}

/**
 * Convert rich-text HTML to readable plain text: block elements become newlines,
 * list items get a bullet, tags are stripped, entities decoded, whitespace
 * collapsed. Question/option/fact text is stored as HTML and is unreadable raw
 * in a cell. Plain strings (no markup/entities) pass through untouched.
 *
 * Dependency-free by design: html-to-text@10's export-map types don't resolve
 * under this repo's typescript-eslint config, so a small in-repo stripper is used.
 */
export function htmlToPlain(value: string): string {
  if (!value) return '';
  if (!/[<&]/.test(value)) return value; // no markup/entities — nothing to do
  let text = value;
  text = text.replace(/<\s*br\s*\/?>/gi, '\n');
  text = text.replace(/<\s*li[^>]*>/gi, '• ');
  text = text.replace(/<\s*\/\s*(p|div|li|tr|ul|ol|table|h[1-6])\s*>/gi, '\n');
  text = text.replace(/<[^>]+>/g, ''); // strip remaining tags
  text = decodeEntities(text);
  text = text.replace(/[ \t\f\v]+/g, ' ');
  text = text.replace(/ *\n */g, '\n');
  text = text.replace(/\n{3,}/g, '\n\n');
  return text.trim();
}

/** Resolve one language out of a bilingual `{ en, ar }` field, then strip HTML. */
export function langText(value: unknown, lang: 'en' | 'ar'): string {
  return htmlToPlain(langValue(value, lang));
}

/**
 * Resolve one language out of a bilingual `{ en, ar }` field.
 *
 * Admin list endpoints return `name`/`description`/parent names as `{ en, ar }`
 * objects (when called with `language: undefined`). This picks a single language,
 * and is defensive against a plain string (public-shape) or nullish value.
 */
export function langValue(value: unknown, lang: 'en' | 'ar'): string {
  if (typeof value === 'object' && value !== null) {
    return primitiveToString((value as Record<string, unknown>)[lang]);
  }
  return primitiveToString(value);
}

/** Stringify a primitive; anything object-like (or nullish) becomes an empty string. */
function primitiveToString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return '';
}

/** Render a boolean as Arabic yes/no (نعم/لا), matching the legacy sheet. */
export function yesNo(value: boolean | null | undefined): string {
  return value ? 'نعم' : 'لا';
}

/**
 * Format a Date into the export filename timestamp `YYYYMMDD-HHmm`.
 */
export function formatTimestamp(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `-${pad(date.getHours())}${pad(date.getMinutes())}`
  );
}
