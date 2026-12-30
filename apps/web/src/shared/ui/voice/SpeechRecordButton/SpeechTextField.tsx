import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import type { InputProps as MuiInputProps } from '@mui/material/Input';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import type { SxProps, Theme } from '@mui/material/styles';
import TextField, {
  type StandardTextFieldProps,
  type TextFieldVariants,
} from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded';
import MicNoneOutlinedIcon from '@mui/icons-material/MicNoneOutlined';
import MicOffOutlinedIcon from '@mui/icons-material/MicOffOutlined';
import StopRoundedIcon from '@mui/icons-material/StopRounded';
import { SPEECH_ERROR, useSpeechToText } from '../useSpeechToText';
import { appendSpeechTranscript } from '../speechRecognition';
import { SPEECH_RECORD_BUTTON_CONFIG } from './speechRecordButtonConfig';
import {
  SPEECH_RECORD_BUTTON_COPY,
  speechErrorMessage,
} from './speechRecordButtonCopy';
import {
  speechFieldInputSx,
  speechFieldRootSx,
  speechMicAdornmentSx,
  speechMicButtonSx,
  speechRecordErrorSx,
  speechRecordHintSx,
  speechRecordInterimSx,
  speechStatusRowSx,
  speechSubmitButtonSx,
} from './SpeechRecordButton.styled';

type TextFieldSlotProps = NonNullable<StandardTextFieldProps['slotProps']>;
// O slot `input` é mesclado aqui, então precisa ser um objeto.
type InputSlotProps = Partial<Omit<MuiInputProps, 'ref'>>;

export type SpeechTextFieldProps = Omit<
  StandardTextFieldProps,
  'value' | 'onChange' | 'slotProps' | 'variant' | 'minRows' | 'maxRows'
> & {
  variant?: TextFieldVariants;
  value: string;
  /** Recebe o texto, não o evento. */
  onChange: (next: string) => void;
  speechDisabled?: boolean;
  lang?: string;
  /** Seta circular ao lado do microfone. */
  showSubmit?: boolean;
  submitType?: 'button' | 'submit';
  onSubmitClick?: () => void;
  submitDisabled?: boolean;
  submitLoading?: boolean;
  submitAriaLabel?: string;
  /** Se omitido, só vira multilinha quando `minRows` > 1. */
  multiline?: boolean;
  minRows?: number;
  maxRows?: number;
  slotProps?: Omit<TextFieldSlotProps, 'input'> & { input?: InputSlotProps };
};

type SxArray = Extract<SxProps<Theme>, readonly unknown[]>;
type SxItem = SxArray[number];

const isSxArray = (sx: SxProps<Theme>): sx is SxArray => Array.isArray(sx);

const toSxArray = (sx?: SxProps<Theme>): readonly SxItem[] => {
  if (!sx) return [];
  return isSxArray(sx) ? sx : [sx];
};

/**
 * TextField com microfone no canto (voz → texto editável).
 * Estados: ouvindo, permissão/erro, cancelamento; teclado sempre disponível.
 */
export default function SpeechTextField({
  value,
  onChange,
  speechDisabled = false,
  lang = SPEECH_RECORD_BUTTON_CONFIG.lang,
  showSubmit = false,
  submitType = 'button',
  onSubmitClick,
  submitDisabled = false,
  submitLoading = false,
  submitAriaLabel = SPEECH_RECORD_BUTTON_COPY.submitAria,
  multiline,
  minRows = 1,
  maxRows = 6,
  slotProps,
  sx,
  ...textFieldProps
}: SpeechTextFieldProps) {
  const valueRef = useRef(value);
  const [cancelledHint, setCancelledHint] = useState(false);
  const cancelTimerRef = useRef<number | null>(null);

  const effectiveMultiline = multiline ?? minRows > 1;
  const compact = !effectiveMultiline || minRows <= 1;

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(
    () => () => {
      if (cancelTimerRef.current) window.clearTimeout(cancelTimerRef.current);
    },
    [],
  );

  const handleFinalTranscript = useCallback(
    (chunk: string) => {
      const next = appendSpeechTranscript(valueRef.current, chunk);
      valueRef.current = next;
      onChange(next);
    },
    [onChange],
  );

  const handleCancelled = useCallback(() => {
    setCancelledHint(true);
    if (cancelTimerRef.current) window.clearTimeout(cancelTimerRef.current);
    cancelTimerRef.current = window.setTimeout(() => {
      setCancelledHint(false);
      cancelTimerRef.current = null;
    }, 2800);
  }, []);

  const { supported, listening, interimTranscript, error, clearError, toggle } =
    useSpeechToText({
      lang,
      onFinalTranscript: handleFinalTranscript,
      onCancelled: handleCancelled,
    });

  const handleTextChange = (
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    if (error && error !== SPEECH_ERROR.unsupported) {
      clearError();
    }
    if (cancelledHint) setCancelledHint(false);
    onChange(event.target.value);
  };

  const errorMessage = speechErrorMessage(error);
  const voiceBlocked = !supported || error === SPEECH_ERROR.audioCapture;
  const showMicOff = voiceBlocked || error === SPEECH_ERROR.permission;
  const inputSlotProps: InputSlotProps = slotProps?.input || {};

  let micIcon = <MicNoneOutlinedIcon fontSize="small" />;
  if (listening) micIcon = <StopRoundedIcon fontSize="small" />;
  else if (showMicOff) micIcon = <MicOffOutlinedIcon fontSize="small" />;

  let micAria = SPEECH_RECORD_BUTTON_COPY.startAria;
  if (listening) micAria = SPEECH_RECORD_BUTTON_COPY.stopAria;
  else if (showMicOff) micAria = SPEECH_RECORD_BUTTON_COPY.unavailableAria;

  return (
    <Stack sx={speechFieldRootSx}>
      <TextField
        {...textFieldProps}
        value={value}
        onChange={handleTextChange}
        multiline={effectiveMultiline}
        minRows={effectiveMultiline ? minRows : undefined}
        maxRows={effectiveMultiline ? maxRows : undefined}
        sx={[...toSxArray(speechFieldInputSx({ compact })), ...toSxArray(sx)]}
        slotProps={{
          ...slotProps,
          input: {
            ...inputSlotProps,
            endAdornment: (
              <InputAdornment
                position="end"
                sx={speechMicAdornmentSx({ compact })}
              >
                {inputSlotProps.endAdornment}
                <IconButton
                  type="button"
                  size="small"
                  onClick={toggle}
                  disabled={speechDisabled || voiceBlocked}
                  aria-label={micAria}
                  aria-pressed={listening}
                  title={micAria}
                  sx={speechMicButtonSx(listening)}
                >
                  {micIcon}
                </IconButton>
                {showSubmit ? (
                  <IconButton
                    type={submitType}
                    size="small"
                    onClick={
                      submitType === 'button' ? onSubmitClick : undefined
                    }
                    disabled={submitDisabled || submitLoading || speechDisabled}
                    aria-label={submitAriaLabel}
                    title={submitAriaLabel}
                    sx={speechSubmitButtonSx}
                  >
                    {submitLoading ? (
                      <CircularProgress size={16} color="inherit" />
                    ) : (
                      <ArrowUpwardRoundedIcon fontSize="small" />
                    )}
                  </IconButton>
                ) : null}
              </InputAdornment>
            ),
          },
        }}
      />

      <Stack sx={speechStatusRowSx} aria-live="polite">
        {listening ? (
          <Typography variant="caption" sx={speechRecordHintSx}>
            {SPEECH_RECORD_BUTTON_COPY.listeningHint}
          </Typography>
        ) : null}

        {listening && interimTranscript ? (
          <Typography variant="caption" sx={speechRecordInterimSx}>
            {SPEECH_RECORD_BUTTON_COPY.interimPrefix} {interimTranscript}
          </Typography>
        ) : null}

        {!listening && cancelledHint && !errorMessage ? (
          <Typography variant="caption" sx={speechRecordHintSx}>
            {SPEECH_RECORD_BUTTON_COPY.cancelledHint}
          </Typography>
        ) : null}

        {errorMessage ? (
          <Typography variant="caption" sx={speechRecordErrorSx} role="alert">
            {errorMessage}
          </Typography>
        ) : null}
      </Stack>
    </Stack>
  );
}
