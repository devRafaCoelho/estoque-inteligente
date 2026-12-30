import type { ChatReply } from '../../domain/chat.js';
import { answerFromContext } from '../../domain/context.js';
import { periodArg, textArg } from '../../domain/intent.js';
import { answer, financeTip, listProposal } from '../../domain/proposals.js';
import type { HomeData } from '../ports/home-data.js';
import {
  requiredText,
  type AssistantTool,
  type ToolInput,
} from './assistant-tool.js';

export class AnswerTool implements AssistantTool {
  readonly definition = {
    name: 'answer' as const,
    description:
      "Responde perguntas factuais sobre estoque, lista ou situação geral usando só os dados do app. Use para 'quanto tenho de X', 'o que está acabando', etc.",
    parameters: requiredText('question', 'Pergunta do usuário em português'),
  };
  readonly failure = {
    code: 'answer_failed',
    content: 'Não consegui responder agora. Tente novamente.',
  };

  async run({ args, message, context }: ToolInput): Promise<ChatReply> {
    return answer(
      answerFromContext(textArg(args, 'question', message), context),
    );
  }
}

export class ShoppingListTool implements AssistantTool {
  readonly definition = {
    name: 'propose_shopping_list' as const,
    description:
      'Propõe itens para a lista de compras com regras do estoque (baixos, zerados). Não grava a lista — o usuário confirma no card/CTA.',
    parameters: {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          enum: ['rules'],
          description: 'Modo de geração (apenas rules nesta versão)',
        },
      },
    },
  };
  readonly failure = {
    code: 'generate_failed',
    content: 'Não consegui ler a lista de compras agora.',
  };

  constructor(private readonly home: HomeData) {}

  async run({ scope }: ToolInput): Promise<ChatReply> {
    return listProposal(await this.home.listPreview(scope));
  }
}

export class FinanceTipTool implements AssistantTool {
  readonly definition = {
    name: 'finance_tip' as const,
    description:
      'Retorna resumo de gastos do mês e dicas financeiras do app (mesma base da tela Financeiro). Só leitura — sem mutação.',
    parameters: {
      type: 'object',
      properties: {
        year: { type: 'integer', description: 'Ano opcional' },
        month: { type: 'integer', description: 'Mês 1–12 opcional' },
      },
    },
  };
  readonly failure = {
    code: 'finance_failed',
    content: 'Não consegui ler o financeiro agora.',
  };

  constructor(private readonly home: HomeData) {}

  async run({ scope, args, context }: ToolInput): Promise<ChatReply> {
    const year = periodArg(args, 'year');
    const month = periodArg(args, 'month');
    const custom = year !== undefined || month !== undefined;
    const [spending, tips] = await Promise.all([
      context.spending ?? this.home.spending(scope),
      (!custom && context.tips) || this.home.tips(scope, { year, month }),
    ]);
    return financeTip(spending.month, tips);
  }
}
