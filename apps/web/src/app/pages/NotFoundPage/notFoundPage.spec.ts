import { describe, expect, it } from 'vitest';
import { notFoundAction } from './notFoundAction';

describe('notFoundAction', () => {
  it('sends an authenticated visitor to the dashboard [CA-04]', () => {
    expect(notFoundAction(true)).toEqual({
      path: '/dashboard',
      label: 'Ir ao início',
    });
  });

  it('sends a visitor without a session to login [CA-05]', () => {
    expect(notFoundAction(false)).toEqual({
      path: '/login',
      label: 'Ir para o login',
    });
  });
});
