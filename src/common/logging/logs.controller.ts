import {
  Controller,
  Get,
  Param,
  UseGuards,
  Res,
  NotFoundException,
  BadRequestException,
  StreamableFile,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import * as fs from 'fs';
import * as path from 'path';
import { AppLoggerService } from './app-logger.service';
import { AdminGuard } from '../guards/admin.guard';
import { PermissionGuard } from '../../access-control/guards/permission.guard';
import { RequirePermission } from '../../access-control/decorators/require-permission.decorator';
import { ApiStandardAdminErrors } from '../swagger/api-standard-responses';

@ApiTags('System Logs')
@ApiBearerAuth()
@Controller('logs')
@UseGuards(AdminGuard, PermissionGuard)
@RequirePermission('READ', 'SYSTEM_LOGS')
export class LogsController {
  private readonly logsDirectory: string;

  constructor(private readonly logger: AppLoggerService) {
    this.logger.setContext('LogsController');
    this.logsDirectory = path.resolve(process.cwd(), 'logs');
  }

  @Get()
  @ApiOperation({ summary: 'List all available log files' })
  @ApiStandardAdminErrors({ include409: false })
  @ApiResponse({ status: 200, description: 'List of log files' })
  async listLogs(): Promise<{
    success: boolean;
    data: Array<{ filename: string; size: number; modified: string }>;
  }> {
    if (!fs.existsSync(this.logsDirectory)) {
      return { success: true, data: [] };
    }

    const files = fs.readdirSync(this.logsDirectory);
    const logFiles = files
      .filter((file) => file.endsWith('.log') || file.endsWith('.log.gz'))
      .map((filename) => {
        const filePath = path.join(this.logsDirectory, filename);
        const stats = fs.statSync(filePath);
        return {
          filename,
          size: stats.size,
          modified: stats.mtime.toISOString(),
        };
      })
      .sort(
        (a, b) =>
          new Date(b.modified).getTime() - new Date(a.modified).getTime(),
      );

    this.logger.log(`Listed ${logFiles.length} log files`);
    return { success: true, data: logFiles };
  }

  @Get('tail/:lines')
  @ApiOperation({ summary: 'Get last N lines of the current log' })
  @ApiStandardAdminErrors({ include409: false })
  @ApiParam({ name: 'lines', example: 100 })
  async tailLog(@Param('lines') linesParam: string): Promise<{
    success: boolean;
    data: { filename: string; lines: string[]; totalLines: number };
  }> {
    const numLines = Math.min(
      Math.max(1, parseInt(linesParam, 10) || 100),
      1000,
    );

    if (!fs.existsSync(this.logsDirectory)) {
      throw new NotFoundException('No logs directory found');
    }

    const files = fs.readdirSync(this.logsDirectory);
    const logFiles = files
      .filter(
        (f) => f.startsWith('app-') && f.endsWith('.log') && !f.endsWith('.gz'),
      )
      .sort()
      .reverse();

    if (logFiles.length === 0) {
      throw new NotFoundException('No log files found');
    }

    const latestFile = logFiles[0];
    const filePath = path.join(this.logsDirectory, latestFile);

    const content = fs.readFileSync(filePath, 'utf-8');
    const allLines = content.split('\n').filter((line) => line.trim());
    const lastLines = allLines.slice(-numLines);

    this.logger.log(`Tailed ${numLines} lines from ${latestFile}`);

    return {
      success: true,
      data: {
        filename: latestFile,
        lines: lastLines,
        totalLines: lastLines.length,
      },
    };
  }

  @Get(':filename')
  @ApiOperation({ summary: 'Get log file content' })
  @ApiStandardAdminErrors({ include409: false })
  @ApiParam({ name: 'filename', example: 'app-2024-01-22.log' })
  @ApiResponse({ status: 200, description: 'Log file content streamed' })
  @ApiResponse({ status: 404, description: 'Log file not found' })
  async getLogFile(
    @Param('filename') filename: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    if (!this.isValidLogFilename(filename)) {
      throw new BadRequestException(
        'Invalid filename. Only .log and .log.gz files are allowed',
      );
    }

    const filePath = path.join(this.logsDirectory, filename);
    const resolvedPath = path.resolve(filePath);
    if (!resolvedPath.startsWith(path.resolve(this.logsDirectory))) {
      throw new BadRequestException('Invalid file path');
    }

    if (!fs.existsSync(filePath)) {
      throw new NotFoundException(`Log file '${filename}' not found`);
    }

    this.logger.log(`Streaming log file: ${filename}`);

    const isGzipped = filename.endsWith('.gz');
    const contentType = isGzipped ? 'application/gzip' : 'text/plain';

    res.set({
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${filename}"`,
    });

    const fileStream = fs.createReadStream(filePath);
    return new StreamableFile(fileStream);
  }

  private isValidLogFilename(filename: string): boolean {
    const validPattern = /^[a-zA-Z0-9_-]+\.(log|log\.gz)$/;
    return validPattern.test(filename);
  }
}
