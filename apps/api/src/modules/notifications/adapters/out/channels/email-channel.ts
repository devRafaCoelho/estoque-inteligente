import type {
  EmailMessage,
  EmailSender,
} from '../../../../../shared/email/email-sender.js';
import type {
  Delivery,
  NotificationChannel,
} from '../../../application/ports/notification-channel.js';

export function digestEmail(
  { recipient, notifications }: Delivery,
  appUrl: string,
): EmailMessage {
  const count = notifications.length;
  return {
    template: 'notification-digest',
    to: recipient.email,
    subject: `Seu resumo do Estoque Inteligente (${count})`,
    text: [
      `${recipient.firstName || 'olá'}, um resumo rapidinho pra você`,
      count === 1
        ? 'Tem 1 notificação esperando sua atenção.'
        : `Tem ${count} notificações esperando sua atenção.`,
      notifications.map((n) => `- ${n.title}: ${n.body}`).join('\n'),
      `Ver notificações: ${appUrl}/notificacoes`,
      'Você recebeu este resumo porque ativou o digest por e-mail em Minha Conta.',
    ].join('\n\n'),
  };
}

/**
 * Usa o remetente direto, porque uma falha precisa desfazer a reserva do
 * digest. A prévia (ADR-0018) conta como entrega.
 */
export class EmailChannel implements NotificationChannel {
  readonly timing = 'digest';

  constructor(
    private readonly sender: EmailSender,
    private readonly appUrl: string,
  ) {}

  async deliver(delivery: Delivery): Promise<void> {
    await this.sender.send(digestEmail(delivery, this.appUrl));
  }
}
