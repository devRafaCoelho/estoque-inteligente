const intakeRoutes = require("./intakeRoutes");
const shoppingListRoutes = require("./shoppingListRoutes");
const notificationRoutes = require("./notificationRoutes");
const dashboardRoutes = require("./dashboardRoutes");
const financeRoutes = require("./financeRoutes");
const chatRoutes = require("./chatRoutes");
const shoppingListShareRoutes = require("./shoppingListShareRoutes");

function setRoutes(app) {
  app.use("/api/intakes", intakeRoutes);
  // shares antes de shopping-lists: o router da lista aplica auth em todo /shopping-lists/*
  app.use("/api/shopping-lists/shares", shoppingListShareRoutes);
  app.use("/api/shopping-lists", shoppingListRoutes);
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/dashboard", dashboardRoutes);
  app.use("/api/finance", financeRoutes);
  app.use("/api/chat", chatRoutes);
}

module.exports = setRoutes;
