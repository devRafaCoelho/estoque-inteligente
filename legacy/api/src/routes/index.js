const notificationRoutes = require("./notificationRoutes");
const chatRoutes = require("./chatRoutes");

function setRoutes(app) {
  app.use("/api/notifications", notificationRoutes);
  app.use("/api/chat", chatRoutes);
}

module.exports = setRoutes;
