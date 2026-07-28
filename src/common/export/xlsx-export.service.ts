import { Injectable, Logger, StreamableFile } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import {
  DEFAULT_COLUMN_WIDTH,
  EXPORT_GROUP_PAGE_SIZE,
  EXPORT_PAGE_SIZE,
  EXPORT_ROW_CAP,
  XLSX_CONTENT_TYPE,
} from './export.constants';
import { formatTimestamp } from './export-cell.helpers';
import type {
  ExportCellValue,
  GroupedExportOptions,
  GroupedFromFlatOptions,
  GroupMetaLine,
  XlsxExportOptions,
} from './export.types';

/**
 * Builds styled `.xlsx` workbooks for admin list exports.
 *
 * Generic and stateless: callers supply column definitions and a paged fetcher
 * that reuses the module's existing list query (so filter/search/sort match the
 * GET). Rows are pulled in batches up to {@link EXPORT_ROW_CAP} and written into
 * an in-memory workbook returned as a downloadable {@link StreamableFile}.
 */
@Injectable()
export class XlsxExportService {
  private readonly logger = new Logger(XlsxExportService.name);

  async export<T>(options: XlsxExportOptions<T>): Promise<StreamableFile> {
    const {
      res,
      filename,
      sheetName,
      columns,
      fetchPage,
      rightToLeft = true,
    } = options;

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(sheetName, {
      views: [{ rightToLeft, state: 'frozen', ySplit: 1 }],
    });

    sheet.columns = columns.map((col) => ({
      header: col.header,
      key: col.key,
      width: col.width ?? DEFAULT_COLUMN_WIDTH,
      style: columnStyle(col),
    }));

    this.styleHeaderRow(sheet.getRow(1));

    const { written, allCount } = await this.writeRows(
      sheet,
      columns,
      fetchPage,
    );

    if (allCount > written) {
      this.logger.warn(
        `Export "${filename}" truncated at ${EXPORT_ROW_CAP} of ${allCount} matching rows`,
      );
    }

    const buffer = (await workbook.xlsx.writeBuffer()) as unknown as Buffer;
    res.set({
      'Content-Type': XLSX_CONTENT_TYPE,
      'Content-Disposition': `attachment; filename="${filename}-${formatTimestamp(new Date())}.xlsx"`,
    });
    return new StreamableFile(buffer);
  }

  /** Page through the fetcher, writing rows until exhausted or capped. */
  private async writeRows<T>(
    sheet: ExcelJS.Worksheet,
    columns: XlsxExportOptions<T>['columns'],
    fetchPage: XlsxExportOptions<T>['fetchPage'],
  ): Promise<{ written: number; allCount: number }> {
    let written = 0;
    let skip = 0;
    let allCount = 0;

    while (written < EXPORT_ROW_CAP) {
      const take = Math.min(EXPORT_PAGE_SIZE, EXPORT_ROW_CAP - written);
      const page = await fetchPage(skip, take);
      allCount = page.allCount;

      if (page.rows.length === 0) break;

      for (const row of page.rows) {
        const record: Record<string, ExportCellValue> = {};
        for (const col of columns) {
          record[col.key] = sanitizeCell(col.value(row));
        }
        sheet.addRow(record);
        written += 1;
        if (written >= EXPORT_ROW_CAP) break;
      }

      // Advance by the rows actually returned so paging stays correct even if the
      // underlying service clamps the requested page size.
      skip += page.rows.length;
      if (skip >= allCount) break;
    }

    return { written, allCount };
  }

  private styleHeaderRow(header: ExcelJS.Row): void {
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    header.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF2F5496' },
    };
    header.alignment = { vertical: 'middle', horizontal: 'center' };
    header.height = 22;
  }

  /**
   * Grouped-block export: each group (e.g. a CBQ case / essay Fact) is rendered
   * as a header block — a title row, optional labelled meta lines (the case
   * narrative), then a column-header row and the group's child rows (questions),
   * followed by a spacer. Groups are paged; the total child-row count is capped
   * at {@link EXPORT_ROW_CAP}.
   */
  async exportGrouped<G, R>(
    options: GroupedExportOptions<G, R>,
  ): Promise<StreamableFile> {
    const {
      res,
      filename,
      sheetName,
      groupTitle,
      groupMeta,
      columns,
      fetchGroups,
      fetchRows,
      rightToLeft = true,
    } = options;

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(sheetName, {
      views: [{ rightToLeft }],
    });
    // Column widths only — a grouped sheet has no single global header row.
    sheet.columns = columns.map((col) => ({
      key: col.key,
      width: col.width ?? DEFAULT_COLUMN_WIDTH,
      style: columnStyle(col),
    }));
    const colCount = columns.length;

    let writtenRows = 0;
    let skip = 0;
    let allGroups = 0;
    let truncated = false;

    groups: while (writtenRows < EXPORT_ROW_CAP) {
      const page = await fetchGroups(skip, EXPORT_GROUP_PAGE_SIZE);
      allGroups = page.allCount;
      if (page.rows.length === 0) break;

      for (const group of page.rows) {
        // Fetch children first so groups with no matching rows are skipped
        // entirely (no empty header block) once filters are applied.
        const childRows = await fetchRows(group);
        if (childRows.length === 0) continue;

        this.writeGroupHeader(
          sheet,
          colCount,
          groupTitle(group),
          groupMeta?.(group) ?? [],
        );
        this.styleHeaderRow(sheet.addRow(columns.map((col) => col.header)));

        for (const row of childRows) {
          sheet.addRow(columns.map((col) => sanitizeCell(col.value(row))));
          writtenRows += 1;
          if (writtenRows >= EXPORT_ROW_CAP) {
            truncated = true;
            break groups;
          }
        }

        sheet.addRow([]); // spacer between groups
      }

      skip += page.rows.length;
      if (skip >= allGroups) break;
    }

    if (truncated) {
      this.logger.warn(
        `Grouped export "${filename}" truncated at ${EXPORT_ROW_CAP} child rows`,
      );
    }

    const buffer = (await workbook.xlsx.writeBuffer()) as unknown as Buffer;
    res.set({
      'Content-Type': XLSX_CONTENT_TYPE,
      'Content-Disposition': `attachment; filename="${filename}-${formatTimestamp(new Date())}.xlsx"`,
    });
    return new StreamableFile(buffer);
  }

  /**
   * Grouped-block export driven by a single flat list. Rows must be globally
   * sorted by their group key; a new header block is written whenever the key
   * changes. Total rows are capped at {@link EXPORT_ROW_CAP}.
   */
  async exportGroupedFromFlat<R>(
    options: GroupedFromFlatOptions<R>,
  ): Promise<StreamableFile> {
    const {
      res,
      filename,
      sheetName,
      columns,
      fetchPage,
      groupKey,
      groupTitle,
      groupMeta,
      rightToLeft = true,
    } = options;

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(sheetName, {
      views: [{ rightToLeft }],
    });
    sheet.columns = columns.map((col) => ({
      key: col.key,
      width: col.width ?? DEFAULT_COLUMN_WIDTH,
      style: columnStyle(col),
    }));
    const colCount = columns.length;

    let writtenRows = 0;
    let skip = 0;
    let allRows = 0;
    let truncated = false;
    let currentKey: string | number | undefined;
    let firstGroup = true;

    rows: while (writtenRows < EXPORT_ROW_CAP) {
      const take = Math.min(EXPORT_PAGE_SIZE, EXPORT_ROW_CAP - writtenRows);
      const page = await fetchPage(skip, take);
      allRows = page.allCount;
      if (page.rows.length === 0) break;

      for (const row of page.rows) {
        const key = groupKey(row);
        if (key !== currentKey) {
          if (!firstGroup) sheet.addRow([]); // spacer before the next group
          firstGroup = false;
          currentKey = key;
          this.writeGroupHeader(
            sheet,
            colCount,
            groupTitle(row),
            groupMeta?.(row) ?? [],
          );
          this.styleHeaderRow(sheet.addRow(columns.map((col) => col.header)));
        }
        sheet.addRow(columns.map((col) => col.value(row) ?? ''));
        writtenRows += 1;
        if (writtenRows >= EXPORT_ROW_CAP) {
          truncated = allRows > writtenRows;
          break rows;
        }
      }

      skip += page.rows.length;
      if (skip >= allRows) break;
    }

    if (truncated) {
      this.logger.warn(
        `Grouped export "${filename}" truncated at ${EXPORT_ROW_CAP} rows`,
      );
    }

    const buffer = (await workbook.xlsx.writeBuffer()) as unknown as Buffer;
    res.set({
      'Content-Type': XLSX_CONTENT_TYPE,
      'Content-Disposition': `attachment; filename="${filename}-${formatTimestamp(new Date())}.xlsx"`,
    });
    return new StreamableFile(buffer);
  }

  /** Write a group's title row + labelled meta lines, each merged across all columns. */
  private writeGroupHeader(
    sheet: ExcelJS.Worksheet,
    colCount: number,
    title: string,
    meta: GroupMetaLine[],
  ): void {
    const titleRow = sheet.addRow([sanitizeXmlText(title)]);
    if (colCount > 1)
      sheet.mergeCells(titleRow.number, 1, titleRow.number, colCount);
    titleRow.font = { bold: true, size: 13, color: { argb: 'FF1F3864' } };
    titleRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFD9E1F2' },
    };
    titleRow.height = 20;

    for (const line of meta) {
      const value = metaLineToString(line.value);
      const metaRow = sheet.addRow([
        sanitizeXmlText(`${line.label}: ${value}`),
      ]);
      if (colCount > 1)
        sheet.mergeCells(metaRow.number, 1, metaRow.number, colCount);
      metaRow.font = { italic: true, color: { argb: 'FF44546A' } };
      metaRow.alignment = { wrapText: true, vertical: 'top' };
    }
  }
}

/** Build the exceljs column style from a column's numFmt / wrap options. */
function columnStyle(col: {
  numFmt?: string;
  wrap?: boolean;
}): Partial<ExcelJS.Style> {
  const style: Partial<ExcelJS.Style> = {};
  if (col.numFmt) style.numFmt = col.numFmt;
  if (col.wrap) style.alignment = { wrapText: true, vertical: 'top' };
  return style;
}

/** Stringify a group-meta value for inline display. */
function metaLineToString(value: ExportCellValue): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

/**
 * Strip characters not permitted in XML 1.0 from cell text. Rich-text fields
 * (question HTML, contentJson) can carry control characters that corrupt the
 * .xlsx and make Excel open it in "[Repaired]" mode.
 */
function sanitizeXmlText(text: string): string {
  let out = '';
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    const illegal =
      code <= 0x08 ||
      code === 0x0b ||
      code === 0x0c ||
      (code >= 0x0e && code <= 0x1f) ||
      code === 0xfffe ||
      code === 0xffff;
    if (!illegal) out += ch;
  }
  return out;
}

/** Normalize a cell value: empty for nullish, XML-safe for strings. */
function sanitizeCell(value: ExportCellValue): ExportCellValue {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return sanitizeXmlText(value);
  return value;
}
