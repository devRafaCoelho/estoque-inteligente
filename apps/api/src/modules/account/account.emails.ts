import type { EmailMessage } from '../../shared/email/email-sender.js';
import type { UserRow } from './account.mapper.js';

const VIA: Record<string, string> = {
  google: 'pelo Google',
  apple: 'pela Apple',
};

export function welcomeEmail(
  user: UserRow,
  provider: string,
  appUrl: string,
): EmailMessage {
  const via = VIA[provider] ?? 'com e-mail e senha';
  return {
    template: 'welcome',
    to: user.email,
    subject: 'Bem-vindo(a) ao Estoque Inteligente 🌿',
    text: [
      `Oi, ${user.firstName || 'você'}! Que bom ter você aqui`,
      `Sua conta foi criada ${via} e o Estoque Inteligente já está pronto para facilitar seu dia a dia.`,
      'Comece cadastrando o que você já tem em casa — ou registre uma compra nova.',
      `Abrir meu estoque: ${appUrl}/dashboard`,
    ].join('\n\n'),
  };
}
