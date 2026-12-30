import { ignore, pluginError } from '../native-errors';
import type { VoiceError, VoiceService } from '.';

export interface SpeechDriver {
  available(): Promise<{ available: boolean }>;
  requestPermissions(): Promise<{ speechRecognition: string }>;
  start(options: {
    language: string;
    maxResults: number;
    partialResults: boolean;
    popup: boolean;
  }): Promise<{ matches?: string[] }>;
  stop(): Promise<void>;
}

const ERRORS: [RegExp, VoiceError][] = [
  [/permission/i, 'permission'],
  [/no match|no speech/i, 'no_speech'],
  [/network|server/i, 'network'],
  [/audio/i, 'audio_capture'],
  [/not available/i, 'unsupported'],
];

export const toVoiceError = (error: unknown): VoiceError => {
  const { message } = pluginError(error);
  return ERRORS.find(([pattern]) => pattern.test(message))?.[1] ?? 'unknown';
};

export async function createNativeVoice(
  driver: SpeechDriver,
): Promise<VoiceService> {
  const supported = await driver
    .available()
    .then((r) => r.available)
    .catch(() => false);

  return {
    // Reiniciar o reconhecedor do Android tocaria um aviso a cada pausa.
    singleUtterance: true,
    isSupported: () => supported,
    create({ lang }, handlers) {
      if (!supported) return null;
      let state: 'idle' | 'asking' | 'listening' | 'stopped' = 'idle';
      let disposed = false;
      const emit = (notify: () => void) => {
        if (!disposed) notify();
      };

      const listen = async () => {
        try {
          state = 'asking';
          const { speechRecognition } = await driver.requestPermissions();
          if (disposed || state !== 'asking') return;
          if (speechRecognition !== 'granted') {
            emit(() => handlers.onError('permission'));
            return;
          }
          state = 'listening';
          handlers.onStart();
          const { matches } = await driver.start({
            language: lang,
            maxResults: 1,
            partialResults: false,
            popup: false,
          });
          const final = matches?.[0]?.trim();
          if (final && state === 'listening') {
            emit(() => handlers.onResult({ final, interim: '' }));
          }
        } catch (error) {
          const code = state === 'stopped' ? 'aborted' : toVoiceError(error);
          emit(() => handlers.onError(code));
        } finally {
          state = 'idle';
          emit(() => handlers.onEnd());
        }
      };

      const stop = () => {
        if (state === 'listening') driver.stop().catch(ignore);
        if (state !== 'idle') state = 'stopped';
      };

      return {
        start() {
          if (state === 'idle') void listen();
        },
        stop,
        dispose() {
          disposed = true;
          stop();
        },
      };
    },
  };
}
