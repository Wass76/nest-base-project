import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiConsumes,
  ApiBody,
  ApiOperation,
  ApiBearerAuth,
} from '@nestjs/swagger';
import * as multer from 'multer';
import { FilesService } from './files.service';
import { ApiStandardJwtErrors } from '../common/swagger/api-standard-responses';

const memoryStorage = multer.memoryStorage();

@ApiTags('Files')
@ApiBearerAuth()
@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post('audio')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage,
      limits: { fileSize: 100 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Upload audio file' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiStandardJwtErrors({ include403: false, include404: false })
  uploadAudio(@UploadedFile() file: { buffer: Buffer; originalname: string }): {
    path: string;
  } {
    if (!file) throw new BadRequestException('No file provided');
    const path = this.filesService.saveAudio(file);
    return { path };
  }

  @Post('image')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage,
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  @ApiOperation({ summary: 'Upload image file' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiStandardJwtErrors({ include403: false, include404: false })
  uploadImage(@UploadedFile() file: { buffer: Buffer; originalname: string }): {
    path: string;
  } {
    if (!file) throw new BadRequestException('No file provided');
    const path = this.filesService.saveImage(file);
    return { path };
  }
}
