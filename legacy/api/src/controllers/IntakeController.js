const IntakeConfirmService = require("../services/IntakeConfirmService");

const IntakeController = {
  async confirm(req, res) {
    const result = await IntakeConfirmService.confirm(req.user.id, req.params.id, req.body);
    return res.status(200).json(result);
  },
};

module.exports = IntakeController;
