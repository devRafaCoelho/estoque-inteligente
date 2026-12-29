// Entrada do legado quando ele roda dentro do processo da API Nest (spec 004).
// Não abre porta nem altera o schema: o banco é preparado pelas migrations.
const app = require("./app");
const db = require("./config/db");
const logger = require("./utils/logger");
const GoogleAuthService = require("./services/GoogleAuthService");
const EmailService = require("./services/EmailService");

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
    await GoogleAuthService.warmUp();
  } catch (err) {
    logger.warn("Warm-up inicial incompleto", { error: err.message });
  }
}

async function close() {
  await db.pool.end();
}

module.exports = { app, warmUp, close };
