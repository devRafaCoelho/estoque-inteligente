import { platform } from '../../../platform';

// Helpers para montar a URL pública da lista e o link do WhatsApp.

export const SHARED_LIST_PATH_PREFIX = '/lista-compartilhada';

export function buildSharedListUrl(
  token: string,
  origin: string = platform.share.publicOrigin(),
) {
  const base = (origin || '').replace(/\/$/, '');
  const safeToken = encodeURIComponent((token || '').trim());
  return `${base}${SHARED_LIST_PATH_PREFIX}/${safeToken}`;
}

export function buildWhatsAppShareText(shareUrl: string) {
  return `Olá! Segue minha lista de compras:\n${shareUrl}`;
}

export function buildWhatsAppShareUrl(shareUrl: string) {
  const text = buildWhatsAppShareText(shareUrl);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export async function copyTextToClipboard(text: string) {
  await platform.share.copy(text);
}
