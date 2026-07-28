import { Module } from '@nestjs/common';
import { XlsxExportService } from './xlsx-export.service';

/**
 * Provides the shared {@link XlsxExportService} for admin list exports.
 * Import into any feature module that adds an `/export` endpoint.
 */
@Module({
  providers: [XlsxExportService],
  exports: [XlsxExportService],
})
export class ExportModule {}
