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

export function passwordResetEmail(
  user: UserRow,
  url: string,
  ttlMinutes: number,
): EmailMessage {
  return {
    template: 'password-reset',
    to: user.email,
    subject: 'Redefinir senha · Estoque Inteligente',
    text: [
      `${user.firstName || 'Olá'}, vamos criar uma senha nova?`,
      `O link abaixo é válido por ${ttlMinutes} minutos. Se você não pediu essa alteração, pode ignorar este e-mail.`,
      url,
      'Por segurança, nunca compartilhe este link com outra pessoa.',
    ].join('\n\n'),
  };
}
