// Entrada do legado quando ele roda dentro do processo da API Nest (spec 004).
// Não abre porta nem altera o schema: o banco é preparado pelas migrations.
const app = require("./app");
const db = require("./config/db");
const logger = require("./utils/logger");
const EmailService = require("./services/EmailService");
const ChatQueriesBridge = require("./services/ChatQueriesBridge");
const IntakeDraftsBridge = require("./services/IntakeDraftsBridge");

// O log de requisição passa a ser o do processo único.
logger.http = () => logger;

async function warmUp() {
  try {
    await db.warmUp();
  } catch (err) {
    logger.warn("Falha ao aquecer conexão com o PostgreSQL", { error: err.message });
  }
  try {
    await EmailService.warmUp();
  } catch (err) {
    logger.warn("Warm-up inicial incompleto", { error: err.message });
  }
}

async function close() {
  await db.pool.end();
}

// O assistente cria rascunhos de entrada pelo módulo `inventory` (ADR-0025).
function useIntakeDrafts(drafts) {
  IntakeDraftsBridge.use(drafts);
}

function useStockOutDrafts(drafts) {
  IntakeDraftsBridge.useStockOuts(drafts);
}

// O assistente lê os módulos novos (ADR-0029).
function useChatQueries(queries) {
  ChatQueriesBridge.use(queries);
}

module.exports = {
  app,
  warmUp,
  close,
  useIntakeDrafts,
  useStockOutDrafts,
  useChatQueries,
};
