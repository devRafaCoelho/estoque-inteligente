const multer = require("multer");
const AppError = require("../utils/AppError");
const { uploadMaxBytes } = require("../config/storage");

const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);

function fileFilter(_req, file, cb) {
  if (!ALLOWED_MIME.has(file.mimetype)) {
    return cb(new AppError("Use imagem JPG, PNG ou WebP", 400));
  }
  cb(null, true);
}

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: { fileSize: uploadMaxBytes, files: 1 },
});

/**
 * Aceita um arquivo no campo `image` (multipart/form-data) e o mantém só em
 * memória (`req.file.buffer`): a imagem do cupom nunca é gravada em disco (ADR-0009).
 */
function uploadReceiptImage(req, res, next) {
  upload.single("image")(req, res, (err) => {
    if (!err) return next();

    if (err instanceof AppError) return next(err);

    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return next(
          new AppError(
            `Imagem muito grande (máximo ${Math.round(uploadMaxBytes / (1024 * 1024))} MB)`,
            413,
          ),
        );
      }
      if (err.code === "LIMIT_UNEXPECTED_FILE") {
        return next(new AppError("Campo de arquivo deve se chamar image", 400));
      }
      return next(new AppError(err.message || "Falha no upload", 400));
    }

    return next(err);
  });
}

module.exports = uploadReceiptImage;
