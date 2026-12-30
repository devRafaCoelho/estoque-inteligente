export interface ShareContent {
  title?: string;
  text?: string;
  url?: string;
}

export interface ShareService {
  /** Origem pública usada para montar links compartilháveis. */
  publicOrigin(): string;
  copy(text: string): Promise<void>;
  canShare(): boolean;
  /** Rejeita com `AbortError` quando a pessoa cancela. */
  share(content: ShareContent): Promise<void>;
  openExternal(url: string): void;
}

export function createWebShare(): ShareService {
  return {
    publicOrigin: () =>
      typeof window === 'undefined' ? '' : window.location.origin,
    async copy(text) {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return;
      }
      if (typeof document === 'undefined') {
        throw new Error('Clipboard indisponível');
      }
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.left = '-9999px';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      if (!ok) throw new Error('Não foi possível copiar');
    },
    canShare: () =>
      typeof navigator !== 'undefined' && typeof navigator.share === 'function',
    share: (content) => navigator.share(content),
    openExternal(url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    },
  };
}
