const { Router } = require("express");
const AuthController = require("../controllers/AuthController");
const validateSchema = require("../middlewares/validateSchema");
const validateAuthentication = require("../middlewares/validateAuthentication");
const asyncHandler = require("../utils/asyncHandler");
const {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  oauthTokenSchema,
} = require("../schemas/authSchemas");

const router = Router();


module.exports = router;
