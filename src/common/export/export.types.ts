import type { Response } from 'express';

/** A primitive value that can be written into a worksheet cell. */
export type ExportCellValue =
  | string
  | number
  | boolean
  | Date
  | null
  | undefined;

/**
 * Declarative definition of a single export column.
 *
 * A bilingual `{ en, ar }` field is expressed as two separate columns (one per
 * language), matching the legacy sheet layout.
 */
export interface ExportColumn<T> {
  /** Header text shown in the first (frozen, styled) row. */
  header: string;
  /** Stable key used internally by exceljs to address the column. */
  key: string;
  /** Column width in characters (defaults to {@link DEFAULT_COLUMN_WIDTH}). */
  width?: number;
  /** Optional exceljs number format (e.g. a date format). */
  numFmt?: string;
  /** Wrap long/multi-line text in this column (e.g. stripped HTML). */
  wrap?: boolean;
  /** Extracts the cell value for a given row. */
  value: (row: T) => ExportCellValue;
}

/**
 * A page of rows plus the total count of all matching rows. The shape every
 * module's `fetchPage` adapter must return (map the module's own list key here).
 */
export interface ExportPage<T> {
  allCount: number;
  rows: T[];
}

/** Options for {@link XlsxExportService.export}. */
export interface XlsxExportOptions<T> {
  /** Passthrough Express response; the service sets download headers on it. */
  res: Response;
  /** Base filename (without extension); a timestamp + `.xlsx` is appended. */
  filename: string;
  /** Worksheet (tab) name. */
  sheetName: string;
  /** Column definitions, in display order. */
  columns: ExportColumn<T>[];
  /**
   * Fetches one page of rows. Called repeatedly with increasing `skip` until all
   * matching rows are written or the row cap is reached. Must apply the same
   * filter/search/sort as the list endpoint (pass the list query DTO through).
   */
  fetchPage: (skip: number, take: number) => Promise<ExportPage<T>>;
  /** Render the sheet right-to-left (Arabic-first). Defaults to true. */
  rightToLeft?: boolean;
}

/** A labelled key/value line rendered inside a group's header block. */
export interface GroupMetaLine {
  label: string;
  value: ExportCellValue;
}

/**
 * Options for {@link XlsxExportService.exportGrouped} — a grouped-block layout
 * where each group (e.g. a CBQ case / essay Fact) renders as a header block
 * followed by its child rows (its questions), then the next group.
 *
 * @typeParam G group entity (e.g. a Fact)
 * @typeParam R child row entity (e.g. a question)
 */
export interface GroupedExportOptions<G, R> {
  res: Response;
  filename: string;
  sheetName: string;
  /** Title line for a group's header block (e.g. "Case #12"). */
  groupTitle: (group: G) => string;
  /** Extra labelled lines under the title (e.g. the case narrative, en + ar). */
  groupMeta?: (group: G) => GroupMetaLine[];
  /** Column definitions for the child rows. */
  columns: ExportColumn<R>[];
  /** Fetches one page of groups (reuses the module's list query). */
  fetchGroups: (skip: number, take: number) => Promise<ExportPage<G>>;
  /** Fetches all child rows for one group. */
  fetchRows: (group: G) => Promise<R[]>;
  /** Render the sheet right-to-left (Arabic-first). Defaults to true. */
  rightToLeft?: boolean;
}

/**
 * Options for {@link XlsxExportService.exportGroupedFromFlat} — renders a single
 * flat list as grouped blocks, inserting a header whenever the group key changes.
 *
 * The rows returned by `fetchPage` MUST be globally sorted by `groupKey` so each
 * group is contiguous across page boundaries.
 *
 * @typeParam R the row entity, which also carries its group identity + label
 */
export interface GroupedFromFlatOptions<R> {
  res: Response;
  filename: string;
  sheetName: string;
  /** Column definitions for the rows. */
  columns: ExportColumn<R>[];
  /** Fetches one page of rows, globally sorted by `groupKey`. */
  fetchPage: (skip: number, take: number) => Promise<ExportPage<R>>;
  /** Group identity for a row; a change starts a new block. */
  groupKey: (row: R) => string | number;
  /** Title line for a group's header block, derived from a row in the group. */
  groupTitle: (row: R) => string;
  /** Extra labelled lines under the title, derived from a row in the group. */
  groupMeta?: (row: R) => GroupMetaLine[];
  /** Render the sheet right-to-left (Arabic-first). Defaults to true. */
  rightToLeft?: boolean;
}
