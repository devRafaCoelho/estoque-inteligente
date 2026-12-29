import { Inject, Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import type { EventLogger } from '../logging/logger.js';
import {
  EMAIL_SENDER,
  type EmailMessage,
  type EmailResult,
  type EmailSender,
} from './email-sender.js';

/** Ponto de envio dos módulos: uma falha nunca derruba o chamador. */
@Injectable()
export class SafeEmail {
  constructor(
    @Inject(EMAIL_SENDER) private readonly sender: EmailSender,
    @Inject(PinoLogger) private readonly logger: EventLogger,
  ) {}

  async send(message: EmailMessage): Promise<EmailResult> {
    try {
      return await this.sender.send(message);
    } catch (error) {
      // A mensagem do erro pode conter o destinatário.
      this.logger.warn(
        {
          event: 'email.failed',
          template: message.template,
          reason: error instanceof Error ? error.name : 'unknown',
        },
        'email.failed',
      );
      return { delivered: false };
    }
  }
}
