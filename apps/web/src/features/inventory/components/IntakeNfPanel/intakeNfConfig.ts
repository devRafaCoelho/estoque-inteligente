import type { NfQrPayloadFailure } from '../../lib/nfQrPayload';

export const INTAKE_NF_CONFIG = {
  facingMode: 'environment',
};

export const INTAKE_NF_COPY = {
  scanning: 'Aponte para o QR da nota…',
  reading: 'Lendo nota…',
  scanAgain: 'Escanear de novo',
  stopScan: 'Cancelar',
  backToPhoto: 'Voltar',
  usePhoto: 'Usar foto da nota',
  cameraDenied: 'Não foi possível abrir a câmera. Use a foto da nota.',
  scanError: 'Não li um QR de nota válido. Tente de novo.',
  parseError: 'Não foi possível ler a nota',
  errors: {
    empty: 'QR vazio',
    notFound: 'Não encontrei a chave de acesso nesse QR',
    length: 'A chave de acesso precisa ter 44 dígitos',
    digits: 'A chave de acesso deve conter só números',
    checkDigit: 'Chave inválida (dígito verificador não confere)',
    state: 'UF da chave não é reconhecida',
    model: 'Só aceitamos NF-e (55) ou NFC-e (65)',
  } satisfies Record<NfQrPayloadFailure, string>,
};

const ERROR_MESSAGES: Record<string, string> = INTAKE_NF_COPY.errors;

export function nfPayloadErrorMessage(reason: string): string {
  return ERROR_MESSAGES[reason] || INTAKE_NF_COPY.errors.notFound;
}
