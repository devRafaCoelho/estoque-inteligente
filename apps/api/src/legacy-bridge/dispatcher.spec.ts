import { describe, expect, it } from 'vitest';
import { createRouteSelector } from './dispatcher.js';

const select = createRouteSelector([
  { methods: ['GET'], path: '/health' },
  { methods: ['GET'], path: '/api/products/:id' },
  { methods: ['POST'], path: '/api/products' },
  { methods: ['*'], path: '/any' },
]);

describe('route selector', () => {
  it.each([
    ['GET', '/health'],
    ['HEAD', '/health'],
    ['GET', '/HEALTH/?x=1'],
    ['GET', '/api/products/42'],
    ['POST', '/api/products'],
    ['DELETE', '/any'],
    ['OPTIONS', '/api/products/42'],
  ])('sends %s %s to Nest [CA-02]', (method, url) => {
    expect(select(method, url)).toBe('nest');
  });

  it.each([
    ['GET', '/'],
    ['GET', '/healthz'],
    ['POST', '/health'],
    ['GET', '/api/products'],
    ['GET', '/api/products/42/extra'],
    ['OPTIONS', '/api/intakes'],
  ])('sends %s %s to legacy [CA-02]', (method, url) => {
    expect(select(method, url)).toBe('legacy');
  });

  it('routes a preflight by the requested method [CA-03]', () => {
    expect(select('OPTIONS', '/api/products', 'POST')).toBe('nest');
    expect(select('OPTIONS', '/api/products', 'GET')).toBe('legacy');
  });

  it('refuses route syntax it cannot match', () => {
    expect(() =>
      createRouteSelector([{ methods: ['GET'], path: '/files/*path' }]),
    ).toThrow('/files/*path');
  });
});
