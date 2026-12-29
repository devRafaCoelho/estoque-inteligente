const IntakeService = require("../services/IntakeService");
const IntakeConfirmService = require("../services/IntakeConfirmService");

const IntakeController = {
  async parseText(req, res) {
    const intake = await IntakeService.parseNaturalLanguage(req.user.id, req.body.text);
    return res.status(201).json({ intake });
  },

  async parseImage(req, res) {
    const intake = await IntakeService.parseReceiptPhoto(req.user.id, req.file);
    return res.status(201).json({ intake });
  },

  async parseNfQr(req, res) {
    const intake = await IntakeService.parseNfQr(req.user.id, req.body);
    return res.status(201).json({ intake });
  },

  async confirm(req, res) {
    const result = await IntakeConfirmService.confirm(req.user.id, req.params.id, req.body);
    return res.status(200).json(result);
  },
};

module.exports = IntakeController;
