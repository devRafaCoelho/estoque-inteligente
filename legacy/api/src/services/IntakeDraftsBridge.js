const AppError = require("../utils/AppError");

let drafts = null;
let stockOutDrafts = null;

// Ponte para o módulo `inventory` (ADR-0025), ligada por `embedded.js`.
module.exports = {
  use(fn) {
    drafts = fn;
  },

  async propose(userId, text) {
    if (!drafts) {
      throw new AppError(
        "Não consegui montar a compra. Tente pela tela Entrada ou reformule os itens.",
        503,
      );
    }
    const { intake, error } = await drafts(userId, text);
    if (error) throw new AppError(error.message, error.status, error.details || null);
    return intake;
  },

  useStockOuts(fn) {
    stockOutDrafts = fn;
  },

  async proposeStockOut(userId, text) {
    if (!stockOutDrafts) {
      throw new AppError(
        "Não consegui montar a baixa. Tente pela tela Baixa ou reformule os itens.",
        503,
      );
    }
    const { stockOut, error } = await stockOutDrafts(userId, text);
    if (error) throw new AppError(error.message, error.status, error.details || null);
    return stockOut;
  },
};
