const chatRoutes = require("./chatRoutes");

function setRoutes(app) {
  app.use("/api/chat", chatRoutes);
}

module.exports = setRoutes;
