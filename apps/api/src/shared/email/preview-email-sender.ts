import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { AppConfig } from '../config/config.js';
import type { EventLogger } from '../logging/logger.js';
import type { EmailMessage, EmailResult, EmailSender } from './email-sender.js';

/** Enquanto não houver domínio próprio (ADR-0018), nada é entregue. */
export class PreviewEmailSender implements EmailSender {
  constructor(
    private readonly config: Pick<AppConfig, 'env' | 'emailPreviewDir'>,
    private readonly logger: EventLogger,
  ) {}

  async send(message: EmailMessage): Promise<EmailResult> {
    if (this.config.env === 'development') {
      const dir = path.resolve(this.config.emailPreviewDir);
      await fs.mkdir(dir, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const suffix = randomBytes(3).toString('hex');
      await fs.writeFile(
        path.join(dir, `${stamp}-${message.template}-${suffix}.json`),
        JSON.stringify(message, null, 2),
      );
    }
    this.logger.info(
      { event: 'email.preview', template: message.template },
      'email.preview',
    );
    return { delivered: false };
  }
}
