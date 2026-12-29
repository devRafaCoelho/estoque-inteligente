const UserRepository = require("../repositories/UserRepository");
const UserAuthIdentityRepository = require("../repositories/UserAuthIdentityRepository");

const UserService = {
  async deleteAccount(userId) {
    // F3-4.4: owner com membros ativos não pode apagar a conta
    const HouseholdService = require("./HouseholdService");
    await HouseholdService.assertCanDeleteAccount(userId);

    await UserAuthIdentityRepository.deactivateByUserId(userId);
    await UserRepository.softDelete(userId);
    return { deleted: true };
  },
};

module.exports = UserService;
