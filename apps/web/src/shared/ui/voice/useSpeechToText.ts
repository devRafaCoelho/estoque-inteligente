import { useCallback, useEffect, useRef, useState } from 'react';
import {
  platform,
  type VoiceError,
  type VoiceSession,
} from '../../../platform';

export const SPEECH_ERROR = {
  unsupported: 'unsupported',
  permission: 'permission',
  noSpeech: 'no_speech',
  aborted: 'aborted',
  network: 'network',
  audioCapture: 'audio_capture',
  unknown: 'unknown',
} as const satisfies Record<string, VoiceError>;

export const SPEECH_STATUS = {
  idle: 'idle',
  listening: 'listening',
  error: 'error',
} as const;

export type SpeechStatus = (typeof SPEECH_STATUS)[keyof typeof SPEECH_STATUS];

export interface UseSpeechToTextOptions {
  lang?: string;
  continuous?: boolean;
  interimResults?: boolean;
  onFinalTranscript?: (text: string) => void;
  onCancelled?: () => void;
}

/**
 * Ditado por voz (pt-BR) via `platform.voice`.
 *
 * Estados: idle → listening → idle (cancelamento) | error (permissão/rede/falha).
 */
export function useSpeechToText({
  lang = 'pt-BR',
  continuous: wantsContinuous = true,
  interimResults = true,
  onFinalTranscript,
  onCancelled,
}: UseSpeechToTextOptions = {}) {
  const supported = platform.voice.isSupported();
  const continuous = wantsContinuous && !platform.voice.singleUtterance;
  const [listening, setListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState<VoiceError | null>(
    supported ? null : SPEECH_ERROR.unsupported,
  );

  const sessionRef = useRef<VoiceSession | null>(null);
  const wantListeningRef = useRef(false);
  const userStoppedRef = useRef(false);
  const gotFinalRef = useRef(false);
  const fatalErrorRef = useRef(false);
  const onFinalRef = useRef(onFinalTranscript);
  const onCancelledRef = useRef(onCancelled);

  useEffect(() => {
    onFinalRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  useEffect(() => {
    onCancelledRef.current = onCancelled;
  }, [onCancelled]);

  const cleanupSession = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    session.dispose();
    sessionRef.current = null;
  }, []);

  useEffect(
    () => () => {
      wantListeningRef.current = false;
      cleanupSession();
    },
    [cleanupSession],
  );

  const clearError = useCallback(() => {
    if (!supported) {
      setError(SPEECH_ERROR.unsupported);
      return;
    }
    setError(null);
  }, [supported]);

  const stop = useCallback(() => {
    if (!wantListeningRef.current && !listening) return;
    userStoppedRef.current = true;
    wantListeningRef.current = false;
    setInterimTranscript('');
    try {
      sessionRef.current?.stop();
    } catch {
      // Já estava parado.
    }
    setListening(false);
    onCancelledRef.current?.();
  }, [listening]);

  const start = useCallback(() => {
    if (!supported) {
      setError(SPEECH_ERROR.unsupported);
      return false;
    }

    userStoppedRef.current = false;
    gotFinalRef.current = false;
    fatalErrorRef.current = false;
    setError(null);
    setInterimTranscript('');
    wantListeningRef.current = true;

    cleanupSession();

    const session: VoiceSession | null = platform.voice.create(
      { lang, continuous, interimResults },
      {
        onStart: () => {
          setListening(true);
        },

        onResult: ({ final, interim }) => {
          if (final.trim()) {
            gotFinalRef.current = true;
            onFinalRef.current?.(final.trim());
          }
          setInterimTranscript(interim.trim());
        },

        onError: (code) => {
          if (code === SPEECH_ERROR.aborted && userStoppedRef.current) {
            return;
          }

          if (code === SPEECH_ERROR.noSpeech && wantListeningRef.current) {
            return;
          }

          if (code === SPEECH_ERROR.aborted && wantListeningRef.current) {
            return;
          }

          fatalErrorRef.current = true;
          setError(code);
          wantListeningRef.current = false;
          setListening(false);
          setInterimTranscript('');
        },

        onEnd: () => {
          if (
            session &&
            wantListeningRef.current &&
            continuous &&
            !userStoppedRef.current
          ) {
            try {
              session.start();
              return;
            } catch {
              // Não reiniciou: encerra o ditado abaixo.
            }
          }

          const endedWithoutResult =
            !gotFinalRef.current &&
            !userStoppedRef.current &&
            !fatalErrorRef.current;

          wantListeningRef.current = false;
          setListening(false);
          setInterimTranscript('');

          if (endedWithoutResult) {
            setError(SPEECH_ERROR.noSpeech);
          }
        },
      },
    );

    if (!session) {
      setError(SPEECH_ERROR.unsupported);
      wantListeningRef.current = false;
      return false;
    }

    sessionRef.current = session;

    try {
      session.start();
      return true;
    } catch {
      fatalErrorRef.current = true;
      setError(SPEECH_ERROR.unknown);
      wantListeningRef.current = false;
      setListening(false);
      return false;
    }
  }, [cleanupSession, continuous, interimResults, lang, supported]);

  const toggle = useCallback(() => {
    if (listening || wantListeningRef.current) {
      stop();
      return;
    }
    start();
  }, [listening, start, stop]);

  const status: SpeechStatus = !supported
    ? SPEECH_STATUS.error
    : listening
      ? SPEECH_STATUS.listening
      : error
        ? SPEECH_STATUS.error
        : SPEECH_STATUS.idle;

  return {
    supported,
    status,
    listening,
    interimTranscript,
    error,
    clearError,
    start,
    stop,
    toggle,
  };
}
