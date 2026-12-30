export interface QrScan {
  stop(): void;
}

export class CameraError extends Error {
  constructor(readonly retryable: boolean) {
    super(retryable ? 'Câmera ocupada' : 'Câmera indisponível');
    this.name = 'CameraError';
  }
}

export interface ImageOptions {
  maxEdge?: number;
  quality?: number;
  maxBytes?: number;
}

export interface CameraService {
  /**
   * Captura própria da plataforma. `null` indica que a tela deve usar o
   * seletor de arquivos. A função devolve `null` se a pessoa cancelar.
   */
  capture: ((source: 'camera' | 'gallery') => Promise<File | null>) | null;
  /** Reduz a foto em memória antes do envio (ADR-0009). */
  prepareImage(file: File, options?: ImageOptions): Promise<File>;
  /**
   * Lê um QR e libera a câmera. Rejeita com `CameraError`.
   * `onCancel` avisa que a pessoa fechou o leitor nativo.
   */
  scanQr(
    video: HTMLVideoElement,
    onCode: (text: string) => void,
    onCancel?: () => void,
  ): Promise<QrScan>;
}

const toBlob = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', quality),
  );

export async function compressImage(
  file: File,
  {
    maxEdge = 1600,
    quality = 0.82,
    maxBytes = 1.5 * 1024 * 1024,
  }: ImageOptions = {},
): Promise<File> {
  if (typeof createImageBitmap !== 'function') return file;
  if (file.size <= maxBytes && file.type === 'image/jpeg') return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }
  try {
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let blob = await toBlob(canvas, quality);
    if (blob && blob.size > maxBytes && quality > 0.55) {
      blob = await toBlob(canvas, 0.65);
    }
    if (!blob) return file;
    const name = file.name.replace(/\.[^.]+$/, '').trim() || 'nota';
    return new File([blob], `${name}.jpg`, { type: 'image/jpeg' });
  } finally {
    bitmap.close();
  }
}

export type QrDecoder = (
  video: HTMLVideoElement,
  onCode: (text: string, controls: QrScan) => void,
) => Promise<QrScan>;

const zxingDecoder: QrDecoder = async (video, onCode) => {
  const { BrowserQRCodeReader } = await import('@zxing/browser');
  return new BrowserQRCodeReader().decodeFromConstraints(
    { audio: false, video: { facingMode: { ideal: 'environment' } } },
    video,
    (result, _error, controls) => {
      if (result) onCode(result.getText(), controls);
    },
  );
};

const release = (controls: QrScan) => {
  try {
    controls.stop();
  } catch {
    // A câmera já estava liberada.
  }
};

export function createWebCamera(
  decode: QrDecoder = zxingDecoder,
): CameraService {
  return {
    capture: null,
    prepareImage: compressImage,
    async scanQr(video, onCode) {
      let done = false;
      try {
        const controls = await decode(video, (text, active) => {
          if (done) return;
          done = true;
          release(active);
          onCode(text);
        });
        return {
          stop() {
            done = true;
            release(controls);
          },
        };
      } catch (error) {
        const name = error instanceof Error ? error.name : '';
        // Remontagens costumam abortar a primeira abertura da câmera.
        throw new CameraError(
          name === 'AbortError' || name === 'NotReadableError',
        );
      }
    },
  };
}
