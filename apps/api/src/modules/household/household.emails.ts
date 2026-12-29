import type { EmailMessage } from '../../shared/email/email-sender.js';

export function inviteEmail(input: {
  to: string;
  inviteeFirstName: string | null;
  inviterName: string;
  householdName: string;
  url: string;
  ttlDays: number;
}): EmailMessage {
  return {
    template: 'household-invite',
    to: input.to,
    subject: `${input.inviterName} convidou você para ${input.householdName} · Estoque Inteligente`,
    text: [
      `${input.inviteeFirstName || 'olá'}, você foi convidado(a)`,
      `${input.inviterName} quer compartilhar o estoque da casa com você.`,
      `Ao aceitar, você passa a fazer parte de “${input.householdName}” no Estoque Inteligente. O convite é válido por ${input.ttlDays} dias.`,
      `Aceitar convite: ${input.url}`,
      'Se você não esperava este e-mail, pode ignorá-lo com tranquilidade.',
    ].join('\n\n'),
  };
}
