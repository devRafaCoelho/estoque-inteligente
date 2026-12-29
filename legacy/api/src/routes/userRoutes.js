const { Router } = require("express");
const UserController = require("../controllers/UserController");
const validateSchema = require("../middlewares/validateSchema");
const validateAuthentication = require("../middlewares/validateAuthentication");
const asyncHandler = require("../utils/asyncHandler");
const {
  updateMeSchema,
  changePasswordSchema,
  updatePreferencesSchema,
} = require("../schemas/userSchemas");

const router = Router();

router.use(validateAuthentication);

router.delete("/me", asyncHandler(UserController.deleteAccount));

module.exports = router;
