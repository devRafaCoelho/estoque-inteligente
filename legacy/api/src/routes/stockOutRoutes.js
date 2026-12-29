const { Router } = require("express");
const StockOutController = require("../controllers/StockOutController");
const validateSchema = require("../middlewares/validateSchema");
const validateAuthentication = require("../middlewares/validateAuthentication");
const asyncHandler = require("../utils/asyncHandler");
const { confirmStockOutSchema } = require("../schemas/stockOutSchemas");

// As demais rotas de baixa foram migradas para o módulo `inventory` (spec 010).
const router = Router();

router.use(validateAuthentication);

router.post(
  "/:id/confirm",
  validateSchema(confirmStockOutSchema),
  asyncHandler(StockOutController.confirm),
);

module.exports = router;
