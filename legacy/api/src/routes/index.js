const notificationRoutes = require("./notificationRoutes");
const dashboardRoutes = require("./dashboardRoutes");
const chatRoutes = require("./chatRoutes");

function setRoutes(app) {
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/dashboard", dashboardRoutes);
  app.use("/api/chat", chatRoutes);
}

module.exports = setRoutes;
