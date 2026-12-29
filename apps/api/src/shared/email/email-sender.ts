export interface EmailMessage {
  /** Tipo da mensagem, o único dado que pode ir para o log. */
  template: string;
  to: string;
  subject: string;
  text: string;
}

export interface EmailResult {
  delivered: boolean;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<EmailResult>;
}

export const EMAIL_SENDER = Symbol('EMAIL_SENDER');
