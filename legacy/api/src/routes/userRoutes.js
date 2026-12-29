const { Router } = require("express");
const UserController = require("../controllers/UserController");
const validateAuthentication = require("../middlewares/validateAuthentication");
const asyncHandler = require("../utils/asyncHandler");

const router = Router();

router.use(validateAuthentication);

router.delete("/me", asyncHandler(UserController.deleteAccount));

module.exports = router;
