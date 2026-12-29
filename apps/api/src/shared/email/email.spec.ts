import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InMemoryEmailSender } from '../../../test/in-memory-email-sender.js';
import { testConfig } from '../../../test/test-config.js';
import { createLogger } from '../logging/logger.js';
import { PreviewEmailSender } from './preview-email-sender.js';
import { SafeEmail } from './safe-email.js';

const message = {
  template: 'welcome',
  to: 'ana@example.com',
  subject: 'Assunto privado',
  text: 'Conteúdo privado',
};

describe('email', () => {
  let dir: string;
  let lines: string[];
  const logger = () =>
    createLogger(testConfig(), { write: (line) => void lines.push(line) });

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'email-'));
    lines = [];
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('writes a preview file in development [CA-15]', async () => {
    const sender = new PreviewEmailSender(
      { env: 'development', emailPreviewDir: dir },
      logger(),
    );

    expect(await sender.send(message)).toEqual({ delivered: false });
    const [file = ''] = fs.readdirSync(dir);
    expect(JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'))).toEqual(
      message,
    );
    expect(lines.join('')).not.toContain(message.to);
  });

  it('only logs the template in production [CA-15]', async () => {
    const sender = new PreviewEmailSender(
      { env: 'production', emailPreviewDir: dir },
      logger(),
    );

    await sender.send(message);

    expect(fs.readdirSync(dir)).toEqual([]);
    expect(JSON.parse(lines[0] ?? '{}')).toEqual({
      level: 30,
      time: expect.any(Number),
      service: 'estoque-inteligente-api',
      event: 'email.preview',
      template: 'welcome',
      msg: 'email.preview',
    });
  });

  it('swallows delivery failures [CA-15]', async () => {
    const sender = new InMemoryEmailSender();
    sender.failing = true;

    expect(await new SafeEmail(sender, logger()).send(message)).toEqual({
      delivered: false,
    });
    expect(lines[0]).toContain('email.failed');
    expect(lines[0]).not.toContain(message.to);
  });
});
