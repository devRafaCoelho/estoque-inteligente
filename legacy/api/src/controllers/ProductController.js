const ProductService = require("../services/ProductService");

const ProductController = {
  async consume(req, res) {
    const product = await ProductService.consume(req.user.id, req.params.id, req.body);
    return res.status(200).json({ product });
  },

  async markOut(req, res) {
    const product = await ProductService.markOut(req.user.id, req.params.id);
    return res.status(200).json({ product });
  },
};

module.exports = ProductController;
