const env = require("./env");

module.exports = {
  uploadMaxBytes: env.UPLOAD_MAX_MB * 1024 * 1024,
};
