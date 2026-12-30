import { describe, expect, it, vi } from 'vitest';
import {
  ERROR_BOUNDARY_COPY,
  reportBoundaryError,
} from './errorBoundaryFallback';
import { initMonitoring } from './monitoring';

describe('ErrorBoundary fallback', () => {
  it('uses the error title and reload as the main action [CA-06]', () => {
    expect(ERROR_BOUNDARY_COPY.title).toBe('Algo deu errado');
    expect(ERROR_BOUNDARY_COPY.reload).toBe('Recarregar');
  });

  it('reports a captured render failure [CA-06]', async () => {
    const capture = vi.fn();
    initMonitoring('https://dsn', async () => ({ capture }));
    const error = new Error('render');
    reportBoundaryError(error);
    await vi.waitFor(() =>
      expect(capture).toHaveBeenCalledWith(error, undefined),
    );
  });
});
