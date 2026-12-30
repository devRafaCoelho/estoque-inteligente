import http from 'node:http';
import react from '@vitejs/plugin-react';
import {
  defineConfig,
  loadEnv,
  type ProxyOptions,
  type UserConfig,
} from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

/** Evita ECONNRESET na 1ª request após restart/idle da API (keep-alive morto). */
const apiProxyAgent = new http.Agent({ keepAlive: false });

function apiProxy(target: string): ProxyOptions {
  return {
    target,
    changeOrigin: true,
    agent: apiProxyAgent,
    configure: (proxy) => {
      proxy.on('error', (err, req, res) => {
        console.error(`[vite] http proxy error: ${req?.url || ''}`, err);
        if (res instanceof http.ServerResponse && !res.headersSent) {
          res.writeHead(502, { 'Content-Type': 'application/problem+json' });
          res.end(
            JSON.stringify({
              type: 'urn:estoque-inteligente:problem:bad-gateway',
              title: 'Falha em serviço externo',
              status: 502,
              detail:
                'API indisponível no momento. Tente novamente em instantes.',
              instance: req?.url || '/',
            }),
          );
        }
      });
    },
  };
}
const PRODUCTION_API = 'https://estoque-inteligente-service-api.onrender.com';
const PUBLIC_WEB = 'https://estoque-inteligente-client.vercel.app';

/** Bundle embutido no app Android, sem service worker (ADR-0035). */
function androidBuild(env: Record<string, string>): UserConfig {
  const apiUrl = (env.ANDROID_API_URL || PRODUCTION_API).replace(/\/+$/, '');
  return {
    plugins: [
      react(),
      {
        name: 'android-shell',
        // O Android mantém a tela entre as barras do sistema.
        transformIndexHtml: (html) => html.replace(', viewport-fit=cover', ''),
      },
    ],
    resolve: {
      alias: {
        'virtual:pwa-register': '/src/platform/no-service-worker.ts',
      },
    },
    define: {
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(apiUrl),
      'import.meta.env.VITE_PUBLIC_WEB_URL': JSON.stringify(
        env.VITE_PUBLIC_WEB_URL || PUBLIC_WEB,
      ),
    },
    build: { outDir: 'dist-android' },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  if (mode === 'android') return androidBuild(env);
  const apiTarget = env.VITE_API_BASE_URL || 'http://localhost:3001';

  return {
    plugins: [
      react(),
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.png',
          'pwa-192.png',
          'pwa-512.png',
          'pwa-512-maskable.png',
          'apple-touch-icon.png',
        ],
        manifest: {
          name: 'Estoque Inteligente',
          short_name: 'Estoque',
          description:
            'Controle de estoque doméstico com entradas inteligentes e financeiro simples.',
          theme_color: '#123626',
          background_color: '#0E2A1C',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/',
          lang: 'pt-BR',
          icons: [
            {
              src: 'pwa-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512-maskable.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          navigateFallback: '/index.html',
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        },
        devOptions: {
          enabled: true,
          type: 'module',
          navigateFallback: 'index.html',
        },
      }),
    ],
    server: {
      port: 5173,
      proxy: {
        '/api': apiProxy(apiTarget),
        '/health': apiProxy(apiTarget),
      },
    },
  };
});
