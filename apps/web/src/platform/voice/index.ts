export type VoiceError =
  | 'unsupported'
  | 'permission'
  | 'no_speech'
  | 'aborted'
  | 'network'
  | 'audio_capture'
  | 'unknown';

export interface VoiceOptions {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
}

export interface VoiceHandlers {
  onStart(): void;
  onResult(result: { final: string; interim: string }): void;
  onError(error: VoiceError): void;
  onEnd(): void;
}

export interface VoiceSession {
  /** Lança se não conseguir iniciar. */
  start(): void;
  stop(): void;
  /** Para e desliga os avisos. */
  dispose(): void;
}

export interface VoiceService {
  /** Cada toque captura uma única frase. */
  singleUtterance?: boolean;
  isSupported(): boolean;
  create(options: VoiceOptions, handlers: VoiceHandlers): VoiceSession | null;
}

interface RecognitionResult {
  isFinal: boolean;
  0?: { transcript: string };
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult:
    | ((e: {
        resultIndex: number;
        results: ArrayLike<RecognitionResult>;
      }) => void)
    | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
export interface VoiceWindow {
  isSecureContext: boolean;
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
}

const ERRORS: Record<string, VoiceError> = {
  'not-allowed': 'permission',
  'service-not-allowed': 'permission',
  'no-speech': 'no_speech',
  aborted: 'aborted',
  network: 'network',
  'audio-capture': 'audio_capture',
};

export function createWebVoice(
  win: VoiceWindow | undefined = typeof window === 'undefined'
    ? undefined
    : (window as VoiceWindow),
): VoiceService {
  const ctor = () => win?.SpeechRecognition ?? win?.webkitSpeechRecognition;
  return {
    isSupported: () => Boolean(win?.isSecureContext && ctor()),
    create(options, handlers) {
      const Ctor = ctor();
      if (!Ctor) return null;
      const r = new Ctor();
      r.lang = options.lang;
      r.continuous = options.continuous;
      r.interimResults = options.interimResults;
      r.maxAlternatives = 1;
      r.onstart = () => handlers.onStart();
      r.onresult = (event) => {
        let final = '';
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const piece = result?.[0]?.transcript ?? '';
          if (result?.isFinal) final += piece;
          else interim += piece;
        }
        handlers.onResult({ final: final.trim(), interim: interim.trim() });
      };
      r.onerror = (event) => handlers.onError(ERRORS[event.error] ?? 'unknown');
      r.onend = () => handlers.onEnd();
      const stop = () => {
        try {
          r.stop();
        } catch {
          // Já estava parado.
        }
      };
      return {
        start: () => r.start(),
        stop,
        dispose() {
          r.onstart = r.onresult = r.onerror = r.onend = null;
          stop();
        },
      };
    },
  };
}
