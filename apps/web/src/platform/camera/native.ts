import { ignore, pluginError } from '../native-errors';
import { CameraError, compressImage, type CameraService } from '.';

const CAPTURE_CANCELLED = ['OS-PLUG-CAMR-0006', 'OS-PLUG-CAMR-0020'];
const SCAN_CANCELLED = 'OS-PLUG-BARC-0006';

export interface CameraDriver {
  /** Devolve o endereço local da imagem escolhida. */
  pick(source: 'camera' | 'gallery'): Promise<string | undefined>;
  read(path: string): Promise<Blob>;
  clearTemporary(): Promise<void>;
  /** Abre o leitor em tela cheia. */
  scan(): Promise<string>;
}

export function createNativeCamera(driver: CameraDriver): CameraService {
  // O leitor em tela cheia não pode ser fechado pelo código; uma nova
  // montagem reaproveita o que já está aberto.
  let scanning: Promise<string> | null = null;

  return {
    async capture(source) {
      try {
        const path = await driver.pick(source);
        if (!path) return null;
        const blob = await driver.read(path);
        // Copia os bytes antes de apagar o arquivo temporário.
        const bytes = await blob.arrayBuffer();
        const type = blob.type.startsWith('image/') ? blob.type : 'image/jpeg';
        const extension = type === 'image/jpeg' ? 'jpg' : type.slice(6);
        return new File([bytes], `nota.${extension}`, { type });
      } catch (error) {
        if (CAPTURE_CANCELLED.includes(pluginError(error).code)) return null;
        throw error;
      } finally {
        await driver.clearTemporary().catch(ignore);
      }
    },
    prepareImage: compressImage,
    async scanQr(_video, onCode, onCancel) {
      let active = true;
      scanning ??= driver.scan().finally(() => {
        scanning = null;
      });
      let code: string;
      try {
        code = await scanning;
      } catch (error) {
        if (pluginError(error).code !== SCAN_CANCELLED) {
          throw new CameraError(false);
        }
        onCancel?.();
        return { stop: ignore };
      }
      // Depois de devolver o controle, como no leitor web.
      setTimeout(() => {
        if (active) onCode(code);
      }, 0);
      return {
        stop() {
          active = false;
        },
      };
    },
  };
}
