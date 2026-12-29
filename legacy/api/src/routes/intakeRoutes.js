const { Router } = require("express");
const IntakeController = require("../controllers/IntakeController");
const validateSchema = require("../middlewares/validateSchema");
const validateAuthentication = require("../middlewares/validateAuthentication");
const asyncHandler = require("../utils/asyncHandler");
const aiRateLimit = require("../middlewares/aiRateLimit");
const uploadReceiptImage = require("../middlewares/uploadReceipt");
const {
  parseNaturalLanguageSchema,
  parseNfQrSchema,
  confirmIntakeSchema,
} = require("../schemas/intakeSchemas");

const router = Router();

router.use(validateAuthentication);

router.post(
  "/parse-text",
  aiRateLimit("parse"),
  validateSchema(parseNaturalLanguageSchema),
  asyncHandler(IntakeController.parseText),
);
router.post(
  "/parse-image",
  aiRateLimit("parse"),
  uploadReceiptImage,
  asyncHandler(IntakeController.parseImage),
);
router.post(
  "/parse-nf-qr",
  validateSchema(parseNfQrSchema),
  asyncHandler(IntakeController.parseNfQr),
);
router.post(
  "/:id/confirm",
  validateSchema(confirmIntakeSchema),
  asyncHandler(IntakeController.confirm),
);

module.exports = router;
