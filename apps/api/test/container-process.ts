import { spawn } from 'node:child_process';
import { once } from 'node:events';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { API_DIR } from './database.js';

async function freePort(): Promise<number> {
  const server = net.createServer().listen(0);
  await once(server, 'listening');
  const { port } = server.address() as net.AddressInfo;
  server.close();
  return port;
}

/** Inicia a entrada compilada do container, sem ler o `.env` local. */
export async function startContainer(databaseUrl: string) {
  const port = await freePort();
  const child = spawn(
    process.execPath,
    [path.join(API_DIR, 'dist', 'container.js')],
    {
      cwd: os.tmpdir(),
      env: {
        ...process.env,
        NODE_ENV: 'test',
        PORT: String(port),
        DATABASE_URL: databaseUrl,
        DIRECT_DATABASE_URL: '',
        JWT_SECRET: 'test-secret',
        AI_API_KEY: '',
        SMTP_HOST: '',
        GOOGLE_CLIENT_ID: '',
      },
      stdio: 'ignore',
    },
  );
  const exited = once(child, 'exit').then(([code]) => code as number);
  return { child, exited, url: `http://127.0.0.1:${port}` };
}
