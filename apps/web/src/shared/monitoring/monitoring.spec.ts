import { describe, expect, it, vi } from 'vitest';
import { initMonitoring, reportError } from './monitoring';
import { scrubEvent, scrubUrl } from './scrub';

describe('monitoring', () => {
  it('stays off without a DSN [CA-05]', () => {
    const load = vi.fn();
    expect(initMonitoring('  ', load)).toBe(false);
    expect(load).not.toHaveBeenCalled();
  });

  it('removes tokens from URLs [CA-05]', () => {
    expect(scrubUrl('https://app.test/resetar-senha?token=abc')).toBe(
      'https://app.test/resetar-senha',
    );
    expect(scrubUrl('/lista-compartilhada/abc')).toBe(
      '/lista-compartilhada/[token]',
    );
    expect(scrubUrl('/api/shopping-lists/shares/public/abc/items/1')).toBe(
      '/api/shopping-lists/shares/public/[token]/items/1',
    );
  });

  it('drops personal data from events [CA-05]', () => {
    const event = scrubEvent({
      user: { email: 'a@b.c' },
      request: { url: 'https://app.test/x?token=1', headers: { a: 'b' } },
      breadcrumbs: [
        { category: 'console', message: 'segredo' },
        { category: 'navigation', data: { to: '/x?token=1' } },
      ],
    });
    expect(event).toEqual({
      request: { url: 'https://app.test/x' },
      breadcrumbs: [{ category: 'navigation', data: { to: '/x' } }],
    });
  });

  it('forwards errors once started [CA-05]', async () => {
    const capture = vi.fn();
    initMonitoring('https://dsn', async () => ({ capture }));
    const error = new Error('x');
    reportError(error, { requestId: '1' });
    await vi.waitFor(() =>
      expect(capture).toHaveBeenCalledWith(error, { requestId: '1' }),
    );
  });
});
