import type { IntakeMode } from '../components/IntakeModeTabs/intakeModeTabsConfig';

export const DEFAULT_INTAKE_MODE: IntakeMode = 'photo';

/** Sem query, o fluxo Comprar abre na nota. A querystring antiga escolhe o modo. */
export function resolveInitialMode(searchParams: URLSearchParams): IntakeMode {
  const raw = String(searchParams.get('mode') || '').toLowerCase();
  if (raw === 'photo' || raw === 'qr' || raw === 'nfe' || raw === 'nf') {
    return 'photo';
  }
  if (raw === 'manual') return 'manual';
  // voice legado → texto (mic no mesmo campo)
  if (raw === 'text' || raw === 'voice') return 'text';
  return DEFAULT_INTAKE_MODE;
}

export function shouldStartInQr(searchParams: URLSearchParams): boolean {
  const raw = String(searchParams.get('mode') || '').toLowerCase();
  return raw === 'qr' || raw === 'nfe' || raw === 'nf';
}
