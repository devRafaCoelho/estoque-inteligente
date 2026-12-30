import { describe, expect, it } from 'vitest';
import { ChatMessageRequestSchema } from './chat.js';

describe('chat contracts', () => {
  it('accepts the bodies sent by the legacy web [CA-02]', () => {
    expect(
      ChatMessageRequestSchema.parse({ message: '  oi ', sessionId: null }),
    ).toEqual({ message: 'oi', sessionId: null });
    expect(
      ChatMessageRequestSchema.safeParse({
        message: 'oi',
        sessionId: '6f1c2a4e-8b3d-4c5e-9f70-1a2b3c4d5e6f',
      }).success,
    ).toBe(true);
  });

  it.each([
    { message: '   ' },
    { message: 'a'.repeat(2001) },
    { message: 'oi', sessionId: 'abc' },
  ])('rejects invalid input %#', (body) => {
    expect(ChatMessageRequestSchema.safeParse(body).success).toBe(false);
  });
});
