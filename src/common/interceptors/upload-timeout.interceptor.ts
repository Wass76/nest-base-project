import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import type { Request, Response } from 'express';

export const UPLOAD_TIMEOUTS = {
  IMAGE: 30 * 60 * 1000,
  VIDEO: 2 * 60 * 60 * 1000,
  BOOK: 2 * 60 * 60 * 1000,
  DOCUMENT: 2 * 60 * 60 * 1000,
} as const;

@Injectable()
export class UploadTimeoutInterceptor implements NestInterceptor {
  constructor(private readonly timeoutMs: number) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = context.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    if (request.setTimeout) {
      request.setTimeout(this.timeoutMs);
    }

    if (response.setTimeout) {
      response.setTimeout(this.timeoutMs);
    }

    if (request.socket) {
      request.socket.setTimeout(this.timeoutMs);
    }

    return next.handle();
  }
}

@Injectable()
export class ImageUploadTimeoutInterceptor extends UploadTimeoutInterceptor {
  constructor() {
    super(UPLOAD_TIMEOUTS.IMAGE);
  }
}

@Injectable()
export class VideoUploadTimeoutInterceptor extends UploadTimeoutInterceptor {
  constructor() {
    super(UPLOAD_TIMEOUTS.VIDEO);
  }
}

@Injectable()
export class BookUploadTimeoutInterceptor extends UploadTimeoutInterceptor {
  constructor() {
    super(UPLOAD_TIMEOUTS.BOOK);
  }
}

@Injectable()
export class DocumentUploadTimeoutInterceptor extends UploadTimeoutInterceptor {
  constructor() {
    super(UPLOAD_TIMEOUTS.DOCUMENT);
  }
}
