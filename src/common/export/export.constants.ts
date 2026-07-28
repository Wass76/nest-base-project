/**
 * Shared constants for the admin xlsx export feature.
 */

/** MIME type for a .xlsx (OpenXML spreadsheet) response. */
export const XLSX_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Rows fetched per internal page while streaming an export (matches list limit cap). */
export const EXPORT_PAGE_SIZE = 1000;

/** Groups (e.g. facts/cases) fetched per internal page in a grouped export. */
export const EXPORT_GROUP_PAGE_SIZE = 100;

/** Max child rows fetched per group in a grouped export. */
export const EXPORT_GROUP_ROWS_LIMIT = 1000;

/** Safety cap on total exported rows; beyond this the export is truncated + logged. */
export const EXPORT_ROW_CAP = 5000;

/** Default column width (characters) when a column does not specify one. */
export const DEFAULT_COLUMN_WIDTH = 24;

/** Number format applied to date columns. */
export const EXPORT_DATE_FORMAT = 'yyyy-mm-dd hh:mm';
