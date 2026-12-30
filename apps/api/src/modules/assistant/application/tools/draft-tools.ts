import type { ChatReply } from '../../domain/chat.js';
import { textArg } from '../../domain/intent.js';
import {
  intakeProposal,
  stockOutProposal,
  toolError,
  type Draft,
} from '../../domain/proposals.js';
import {
  ProposalRejected,
  type DraftProposals,
} from '../ports/draft-proposals.js';
import type { ToolDefinition } from '../ports/llm-provider.js';
import {
  requiredText,
  type AssistantTool,
  type ToolInput,
} from './assistant-tool.js';

abstract class DraftTool implements AssistantTool {
  abstract readonly definition: ToolDefinition;
  abstract readonly failure: AssistantTool['failure'];
  protected abstract readonly hint: string;
  protected abstract draft(userId: string, text: string): Promise<Draft>;
  protected abstract proposal(draft: Draft): ChatReply;

  constructor(protected readonly drafts: DraftProposals) {}

  async run({ scope, args, message }: ToolInput): Promise<ChatReply> {
    const { name } = this.definition;
    const text = textArg(args, 'text', message);
    if (text.length < 3) return toolError(name, 'text_required', this.hint);
    try {
      return this.proposal(await this.draft(scope.userId, text));
    } catch (error) {
      if (!(error instanceof ProposalRejected)) throw error;
      const code =
        name === 'propose_intake' && error.status === 503
          ? 'ai_unavailable'
          : 'parse_failed';
      return toolError(name, code, error.message, {
        statusCode: error.status,
      });
    }
  }
}

export class StockOutTool extends DraftTool {
  readonly definition = {
    name: 'propose_stock_out' as const,
    description:
      'Propõe uma baixa de estoque a partir de texto livre. Cria um rascunho (draft) para o usuário revisar no preview — não confirma a baixa.',
    parameters: requiredText(
      'text',
      "Texto descrevendo o consumo, ex.: 'dê baixa em 1 leite e 200g de queijo'",
    ),
  };
  readonly failure = {
    code: 'parse_failed',
    content:
      'Não consegui montar a baixa. Tente pela tela Baixa ou reformule os itens.',
    statusCode: 500,
  };
  protected readonly hint =
    'Para propor uma baixa, descreva o que foi consumido (ex.: dê baixa em 1 leite).';
  protected draft(userId: string, text: string) {
    return this.drafts.stockOut(userId, text);
  }
  protected proposal(draft: Draft) {
    return stockOutProposal(draft);
  }
}

export class IntakeTool extends DraftTool {
  readonly definition = {
    name: 'propose_intake' as const,
    description:
      'Propõe uma compra/entrada de estoque a partir de texto livre. Cria um rascunho (draft) com source chat para o usuário revisar no preview — não confirma nem altera estoque.',
    parameters: requiredText(
      'text',
      "Texto descrevendo a compra, ex.: 'comprei 2kg de arroz e 1 leite'",
    ),
  };
  readonly failure = {
    code: 'parse_failed',
    content:
      'Não consegui montar a compra. Tente pela tela Entrada ou reformule os itens.',
    statusCode: 500,
  };
  protected readonly hint =
    'Para propor uma compra, descreva o que entrou (ex.: comprei 2kg de arroz e 1 leite).';
  protected draft(userId: string, text: string) {
    return this.drafts.intake(userId, text);
  }
  protected proposal(draft: Draft) {
    return intakeProposal(draft);
  }
}
