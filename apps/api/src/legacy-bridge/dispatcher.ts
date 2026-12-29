import type { RequestListener } from 'node:http';
import type { Upstream } from '../shared/logging/logger.js';
import { pathOf } from '../shared/logging/request-id.js';

export interface Route {
  /** Métodos em maiúsculas. `*` aceita qualquer um. */
  methods: string[];
  path: string;
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Mesmas regras do Express: ignora maiúsculas e barra final. */
function compile(path: string): RegExp {
  const segments = path.split('/').filter(Boolean);
  const source = segments
    .map((segment) => {
      if (/^:[A-Za-z0-9_]+$/.test(segment)) return '/[^/]+';
      if (/[:*?{}()[\]\\]/.test(segment)) {
        // Falhar na subida é melhor do que mandar a rota ao lado errado.
        throw new Error(`Caminho de rota não suportado: ${path}`);
      }
      return `/${escape(segment)}`;
    })
    .join('');
  return new RegExp(`^${source}/?$`, 'i');
}

/** Decide qual aplicação atende a requisição. */
export function createRouteSelector(
  routes: Route[],
): (
  method: string,
  url: string | undefined,
  preflightFor?: string,
) => Upstream {
  const table = routes.map((route) => ({
    methods: new Set(route.methods.map((m) => m.toUpperCase())),
    pattern: compile(route.path),
  }));

  return (method, url, preflightFor) => {
    const path = pathOf(url);
    const preflight = method === 'OPTIONS';
    const wanted = preflight ? preflightFor?.toUpperCase() : method;
    const owned = table.some(
      ({ methods, pattern }) =>
        (wanted === undefined ||
          methods.has('*') ||
          methods.has(wanted) ||
          (wanted === 'HEAD' && methods.has('GET'))) &&
        pattern.test(path),
    );
    return owned ? 'nest' : 'legacy';
  };
}

export function createDispatcher(
  upstreamOf: (req: Parameters<RequestListener>[0]) => Upstream,
  handlers: Record<Upstream, RequestListener>,
): RequestListener {
  return (req, res) => handlers[upstreamOf(req)](req, res);
}
