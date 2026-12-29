const { Router } = require("express");
const ProductController = require("../controllers/ProductController");
const validateSchema = require("../middlewares/validateSchema");
const validateAuthentication = require("../middlewares/validateAuthentication");
const asyncHandler = require("../utils/asyncHandler");
const { consumeProductSchema } = require("../schemas/productSchemas");

// As demais rotas de produtos foram migradas para o módulo `catalog` (spec 007).
const router = Router();

router.use(validateAuthentication);

router.post(
  "/:id/consume",
  validateSchema(consumeProductSchema),
  asyncHandler(ProductController.consume),
);
router.post("/:id/mark-out", asyncHandler(ProductController.markOut));

module.exports = router;
