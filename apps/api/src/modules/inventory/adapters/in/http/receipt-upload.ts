import {
  applyDecorators,
  Inject,
  Injectable,
  UseInterceptors,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import type { Request, RequestHandler, Response } from 'express';
import multer from 'multer';
import {
  APP_CONFIG,
  type AppConfig,
} from '../../../../../shared/config/config.js';
import { ProblemException } from '../../../../../shared/errors/problem-exception.js';

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);

const reject = (detail: string, status = 400) =>
  new ProblemException({ status, detail });

/** Recebe a imagem do campo `image` só em memória (ADR-0009). */
@Injectable()
export class ReceiptUploadInterceptor implements NestInterceptor {
  private readonly upload: RequestHandler;
  private readonly maxMb: number;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.maxMb = config.uploadMaxMb;
    this.upload = multer({
      storage: multer.memoryStorage(),
      limits: { fileSize: this.maxMb * 1024 * 1024, files: 1 },
      fileFilter: (_req, file, done) =>
        ALLOWED.has(file.mimetype)
          ? done(null, true)
          : done(reject('Use imagem JPG, PNG ou WebP')),
    }).single('image');
  }

  async intercept(context: ExecutionContext, next: CallHandler) {
    const http = context.switchToHttp();
    await new Promise<void>((resolve, fail) => {
      this.upload(
        http.getRequest<Request>(),
        http.getResponse<Response>(),
        (error?: unknown) => (error ? fail(this.translate(error)) : resolve()),
      );
    });
    return next.handle();
  }

  private translate(error: unknown): ProblemException {
    if (error instanceof ProblemException) return error;
    if (!(error instanceof multer.MulterError))
      return reject('Falha no upload');
    if (error.code === 'LIMIT_FILE_SIZE') {
      return reject(`Imagem muito grande (máximo ${this.maxMb} MB)`, 413);
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      return reject('Campo de arquivo deve se chamar image');
    }
    return reject(error.message || 'Falha no upload');
  }
}

export const ReceiptUpload = () =>
  applyDecorators(
    UseInterceptors(ReceiptUploadInterceptor),
    ApiConsumes('multipart/form-data'),
    ApiBody({
      required: true,
      schema: {
        type: 'object',
        required: ['image'],
        properties: {
          image: {
            type: 'string',
            format: 'binary',
            description: 'JPG, PNG ou WebP',
          },
        },
      },
    }),
  );

export interface UploadedReceipt {
  buffer: Buffer;
  mimetype: string;
  originalname: string;
}

export function requireReceipt(file: UploadedReceipt | undefined) {
  if (!file?.buffer) {
    throw reject('Envie uma imagem no campo image (JPG, PNG ou WebP)');
  }
  return {
    buffer: file.buffer,
    mimeType: file.mimetype || 'image/jpeg',
    fileName: file.originalname,
  };
}
