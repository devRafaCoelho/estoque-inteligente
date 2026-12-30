/**
 * Resolve um path interno seguro pós-login (evita open redirect).
 * Navegadores tratam `\` como `/`, então `/\host` sairia do site.
 */
export function resolveSafeInternalPath(
  redirectParam: string | null | undefined,
  fallback = '/dashboard',
): string {
  if (!redirectParam || typeof redirectParam !== 'string') {
    return fallback;
  }
  if (
    !redirectParam.startsWith('/') ||
    redirectParam.startsWith('//') ||
    redirectParam.includes('\\')
  ) {
    return fallback;
  }
  return redirectParam;
}
