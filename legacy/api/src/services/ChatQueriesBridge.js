const AppError = require("../utils/AppError");

let queries = null;

// Leituras dos módulos novos para o assistente (ADR-0029), ligadas por `embedded.js`.
function call(name, ...args) {
  if (!queries) {
    return Promise.reject(new AppError("Consulta indisponível no momento.", 503));
  }
  return queries[name](...args);
}

module.exports = {
  use(impl) {
    queries = impl;
  },
  financeSummary: (userId) => call("financeSummary", userId),
  financeTips: (userId, period = {}) => call("financeTips", userId, period),
  shoppingList: (userId) => call("shoppingList", userId),
  shoppingPreview: (userId) => call("shoppingPreview", userId),
};
