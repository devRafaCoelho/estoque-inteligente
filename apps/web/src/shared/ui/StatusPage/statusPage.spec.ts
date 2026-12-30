import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { authEnterEnabled, authEnterTotalMs } from '../../lib/authEnterMotion';
import { STATUS_PAGE_COPY } from './statusPageCopy';

const webRoot = join(dirname(fileURLToPath(import.meta.url)), '../../../..');

describe('STATUS_PAGE_COPY', () => {
  it('uses the not-found title from the spec [CA-07]', () => {
    expect(STATUS_PAGE_COPY.notFound.title).toBe(
      'Essa página não está no estoque.',
    );
  });

  it('uses the error title and reload action [CA-06]', () => {
    expect(STATUS_PAGE_COPY.error.title).toBe('Algo deu errado');
    expect(STATUS_PAGE_COPY.error.reload).toBe('Recarregar');
  });
});

describe('authEnterMotion', () => {
  it('disables the entrance animation when motion is reduced [CA-08]', () => {
    expect(authEnterEnabled(true)).toBe(false);
    expect(authEnterTotalMs(true)).toBe(0);
  });
});

describe('web package.json', () => {
  it('does not add a new UI or animation library [CA-09]', () => {
    const pkg = JSON.parse(
      readFileSync(join(webRoot, 'package.json'), 'utf8'),
    ) as { dependencies: Record<string, string> };
    expect(pkg.dependencies['framer-motion']).toBeUndefined();
    expect(pkg.dependencies['@mui/material']).toBeDefined();
  });
});
