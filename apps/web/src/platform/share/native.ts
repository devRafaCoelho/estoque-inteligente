import { ignore, pluginError } from '../native-errors';
import type { ShareContent, ShareService } from '.';

export interface ShareDriver {
  copy(text: string): Promise<void>;
  share(content: ShareContent): Promise<unknown>;
  open(url: string): Promise<void>;
}

export function createNativeShare(
  publicOrigin: string,
  driver: ShareDriver,
): ShareService {
  return {
    publicOrigin: () => publicOrigin.replace(/\/+$/, ''),
    copy: (text) => driver.copy(text),
    canShare: () => true,
    async share(content) {
      try {
        await driver.share(content);
      } catch (error) {
        if (/cancel/i.test(pluginError(error).message)) {
          throw new DOMException('Compartilhamento cancelado', 'AbortError');
        }
        throw error;
      }
    },
    openExternal(url) {
      if (/^https?:\/\//i.test(url)) driver.open(url).catch(ignore);
    },
  };
}
