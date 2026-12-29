const UserService = require("../services/UserService");

const UserController = {
  async deleteAccount(req, res) {
    const result = await UserService.deleteAccount(req.user.id);
    return res.status(200).json(result);
  },
};

module.exports = UserController;
