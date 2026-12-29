import type {
  EmailMessage,
  EmailResult,
  EmailSender,
} from '../src/shared/email/email-sender.js';

export class InMemoryEmailSender implements EmailSender {
  readonly sent: EmailMessage[] = [];
  failing = false;

  async send(message: EmailMessage): Promise<EmailResult> {
    if (this.failing) throw new Error(`cannot deliver to ${message.to}`);
    this.sent.push(message);
    return { delivered: true };
  }
}
