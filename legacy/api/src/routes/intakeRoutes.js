const { Router } = require("express");
const IntakeController = require("../controllers/IntakeController");
const validateSchema = require("../middlewares/validateSchema");
const validateAuthentication = require("../middlewares/validateAuthentication");
const asyncHandler = require("../utils/asyncHandler");
const {
  parseNfQrSchema,
  confirmIntakeSchema,
} = require("../schemas/intakeSchemas");

const router = Router();

router.use(validateAuthentication);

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
