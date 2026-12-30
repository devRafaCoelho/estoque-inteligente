/** Junta um trecho de STT ao texto já digitado/editável. */
export function appendSpeechTranscript(
  current: string | null | undefined,
  chunk: string | null | undefined,
): string {
  const base = (current || '').trimEnd();
  const next = (chunk || '').trim();
  if (!next) return base;
  if (!base) return next;
  return /[\s,;:(/-]$/.test(base) ? `${base}${next}` : `${base} ${next}`;
}
