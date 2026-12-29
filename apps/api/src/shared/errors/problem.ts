import type { FieldError, ProblemDetails } from '@estoque/contracts';

export type LegacyDetails = NonNullable<ProblemDetails['details']>;

export interface Problem {
  status: number;
  detail?: string;
  errors?: FieldError[];
  details?: LegacyDetails;
}

interface ProblemKind {
  code: string;
  title: string;
  detail: string;
}

const KINDS: Record<number, ProblemKind> = {
  400: {
    code: 'bad-request',
    title: 'Requisição inválida',
    detail: 'Requisição inválida',
  },
  401: {
    code: 'unauthorized',
    title: 'Não autenticado',
    detail: 'Autenticação necessária',
  },
  403: { code: 'forbidden', title: 'Acesso negado', detail: 'Acesso negado' },
  404: {
    code: 'not-found',
    title: 'Não encontrado',
    detail: 'Recurso não encontrado',
  },
  405: {
    code: 'method-not-allowed',
    title: 'Método não permitido',
    detail: 'Método não permitido',
  },
  409: {
    code: 'conflict',
    title: 'Conflito',
    detail: 'Conflito com o estado atual do recurso',
  },
  410: {
    code: 'gone',
    title: 'Indisponível',
    detail: 'Este recurso não está mais disponível',
  },
  413: {
    code: 'payload-too-large',
    title: 'Conteúdo muito grande',
    detail: 'Conteúdo muito grande',
  },
  415: {
    code: 'unsupported-media-type',
    title: 'Formato não suportado',
    detail: 'Formato de conteúdo não suportado',
  },
  422: {
    code: 'validation-error',
    title: 'Dados inválidos',
    detail: 'Dados inválidos',
  },
  429: {
    code: 'too-many-requests',
    title: 'Muitas requisições',
    detail: 'Muitas requisições. Tente novamente mais tarde',
  },
  500: {
    code: 'internal-error',
    title: 'Erro interno',
    detail: 'Erro interno do servidor',
  },
  502: {
    code: 'bad-gateway',
    title: 'Falha em serviço externo',
    detail: 'Falha ao consultar um serviço externo',
  },
  503: {
    code: 'service-unavailable',
    title: 'Serviço indisponível',
    detail: 'Serviço indisponível no momento',
  },
  504: {
    code: 'gateway-timeout',
    title: 'Tempo esgotado',
    detail: 'Um serviço externo demorou demais para responder',
  },
};

function kindOf(status: number): ProblemKind {
  return (
    KINDS[status] ??
    (status >= 500
      ? {
          code: 'server-error',
          title: 'Erro no servidor',
          detail: 'Erro interno do servidor',
        }
      : {
          code: 'client-error',
          title: 'Erro na requisição',
          detail: 'Não foi possível concluir a requisição',
        })
  );
}

export function toProblemDetails(
  problem: Problem,
  instance: string,
): ProblemDetails {
  const kind = kindOf(problem.status);
  const detail = problem.detail ?? kind.detail;
  return {
    type: `urn:estoque-inteligente:problem:${kind.code}`,
    title: kind.title,
    status: problem.status,
    detail,
    instance,
    ...(problem.errors && { errors: problem.errors }),
    error: detail,
    ...(problem.details && { details: problem.details }),
  };
}
