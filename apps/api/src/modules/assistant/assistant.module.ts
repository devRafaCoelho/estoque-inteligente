import {
  Inject,
  Module,
  type DynamicModule,
  type OnModuleInit,
} from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { APP_CONFIG, type AppConfig } from '../../shared/config/config.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { construct, dep, provide } from '../../shared/di/providers.js';
import { DomainErrorRegistry } from '../../shared/errors/domain-error.registry.js';
import type { EventLogger } from '../../shared/logging/logger.js';
import { AccountDeletionHooks } from '../account/account-deletion.hook.js';
import { CatalogDirectoryService } from '../catalog/catalog-directory.service.js';
import { FinanceModule } from '../finance/finance.module.js';
import { FinanceReader } from '../finance/finance-reader.js';
import { IntakeDraftsFacade } from '../inventory/adapters/in/intake-drafts.facade.js';
import { ShoppingListService } from '../shopping/shopping-list.service.js';
import { ChatController } from './adapters/in/http/chat.controller.js';
import { GeminiLlmProvider } from './adapters/out/gemini-llm-provider.js';
import { InventoryDraftProposals } from './adapters/out/inventory-draft-proposals.js';
import { ModulesHomeData } from './adapters/out/modules-home-data.js';
import { PinoAssistantLogger } from './adapters/out/pino-assistant-logger.js';
import { PrismaChatRepository } from './adapters/out/prisma-chat-repository.js';
import {
  ASSISTANT_LOGGER,
  type AssistantLogger,
} from './application/ports/assistant-logger.js';
import {
  CHAT_REPOSITORY,
  type ChatRepository,
} from './application/ports/chat-repository.js';
import {
  DRAFT_PROPOSALS,
  type DraftProposals,
} from './application/ports/draft-proposals.js';
import { HOME_DATA, type HomeData } from './application/ports/home-data.js';
import {
  LLM_PROVIDER,
  type LlmProvider,
} from './application/ports/llm-provider.js';
import {
  ASSISTANT_TOOLS,
  type AssistantTool,
} from './application/tools/assistant-tool.js';
import { assistantTools } from './application/tools/index.js';
import { GetChatSession } from './application/use-cases/get-chat-session.js';
import { SendChatMessage } from './application/use-cases/send-chat-message.js';
import { AssistantError, InvalidChatCursorError } from './domain/chat.js';

const chats = dep<ChatRepository>(CHAT_REPOSITORY);
const home = dep<HomeData>(HOME_DATA);

@Module({
  controllers: [ChatController],
  providers: [
    provide(
      CHAT_REPOSITORY,
      [dep<TransactionRunner>(TransactionRunner)],
      (tx) => new PrismaChatRepository(tx),
    ),
    provide(
      ASSISTANT_LOGGER,
      [dep<EventLogger>(PinoLogger)],
      (l) => new PinoAssistantLogger(l),
    ),
    provide(LLM_PROVIDER, [dep<AppConfig>(APP_CONFIG)], ({ ai }) =>
      ai.apiKey ? new GeminiLlmProvider({ ...ai, apiKey: ai.apiKey }) : null,
    ),
    provide(
      HOME_DATA,
      [
        dep<CatalogDirectoryService>(CatalogDirectoryService),
        dep<ShoppingListService>(ShoppingListService),
        dep<FinanceReader>(FinanceReader),
      ],
      (...sources) => new ModulesHomeData(...sources),
    ),
    provide(
      DRAFT_PROPOSALS,
      [
        dep<IntakeDraftsFacade>(IntakeDraftsFacade),
        dep<DomainErrorRegistry>(DomainErrorRegistry),
      ],
      (drafts, errors) => new InventoryDraftProposals(drafts, errors),
    ),
    provide(
      ASSISTANT_TOOLS,
      [home, dep<DraftProposals>(DRAFT_PROPOSALS)],
      assistantTools,
    ),
    construct(GetChatSession, chats),
    construct(
      SendChatMessage,
      chats,
      home,
      dep<LlmProvider | null>(LLM_PROVIDER),
      dep<AssistantTool[]>(ASSISTANT_TOOLS),
      dep<AssistantLogger>(ASSISTANT_LOGGER),
    ),
  ],
})
export class AssistantModule implements OnModuleInit {
  /** `imports` traz os módulos de conta, catálogo, estoque e compras. */
  static withDeps(imports: DynamicModule[]): DynamicModule {
    return { module: AssistantModule, imports: [FinanceModule, ...imports] };
  }

  constructor(
    private readonly errors: DomainErrorRegistry,
    private readonly deletionHooks: AccountDeletionHooks,
    @Inject(CHAT_REPOSITORY) private readonly chats: ChatRepository,
  ) {}

  onModuleInit(): void {
    this.errors.register(AssistantError, (error) => {
      const detail = error.message;
      return error instanceof InvalidChatCursorError
        ? {
            status: 422,
            detail,
            errors: [{ field: 'cursor', message: detail }],
          }
        : { status: 404, detail };
    });
    this.deletionHooks.register({
      beforeDelete: (userId) => this.chats.deleteAll(userId),
    });
  }
}
