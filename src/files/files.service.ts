import { Injectable, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';

const AUDIO_EXTENSIONS = ['.mp3', '.wav', '.m4a', '.ogg', '.webm'];
const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];

@Injectable()
export class FilesService {
  private readonly uploadDir: string;
  private readonly audioDir: string;
  private readonly imageDir: string;

  constructor(private configService: ConfigService) {
    const base = this.configService.get<string>('UPLOAD_DIR', 'uploads');
    this.uploadDir = path.resolve(process.cwd(), base);
    this.audioDir = path.join(this.uploadDir, 'audio');
    this.imageDir = path.join(this.uploadDir, 'images');
    this.ensureDirs();
  }

  private ensureDirs() {
    for (const dir of [this.uploadDir, this.audioDir, this.imageDir]) {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
  }

  saveAudio(file: { buffer: Buffer; originalname: string }): string {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!AUDIO_EXTENSIONS.includes(ext)) {
      throw new BadRequestException(
        'Invalid audio format. Allowed: mp3, wav, m4a, ogg, webm',
      );
    }
    const filename = `${uuidv4()}${ext}`;
    const destPath = path.join(this.audioDir, filename);
    fs.writeFileSync(destPath, file.buffer);
    return `audio/${filename}`;
  }

  saveImage(file: { buffer: Buffer; originalname: string }): string {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!IMAGE_EXTENSIONS.includes(ext)) {
      throw new BadRequestException(
        'Invalid image format. Allowed: jpg, png, gif, webp',
      );
    }
    const filename = `${uuidv4()}${ext}`;
    const destPath = path.join(this.imageDir, filename);
    fs.writeFileSync(destPath, file.buffer);
    return `images/${filename}`;
  }

  getAbsolutePath(relativePath: string): string {
    const normalized = path.normalize(relativePath);
    if (normalized.startsWith('..') || path.isAbsolute(normalized)) {
      throw new BadRequestException('Invalid file path');
    }
    return path.join(this.uploadDir, normalized);
  }

  exists(relativePath: string): boolean {
    const abs = this.getAbsolutePath(relativePath);
    return fs.existsSync(abs);
  }
}
