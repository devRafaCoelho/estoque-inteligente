const StockOutConfirmService = require("../services/StockOutConfirmService");

const StockOutController = {
  async confirm(req, res) {
    const result = await StockOutConfirmService.confirm(req.user.id, req.params.id, req.body);
    return res.status(200).json(result);
  },
};

module.exports = StockOutController;
