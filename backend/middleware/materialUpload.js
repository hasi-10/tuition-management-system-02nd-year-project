const path = require("path");
const multer = require("multer");

// Study Materials + Student Submissions upload middleware. Files are held
// in memory only (multer.memoryStorage) and never written to local disk —
// the controller that runs after this uploads req.file.buffer straight to
// Google Cloud Storage. This is what makes an uploaded PDF available from
// any machine running the backend, not just the one it was uploaded on.
const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB — generous for a lesson/handwritten PDF, not a video

// A study material may also carry an optional cover image, shown on the
// student's Order Material cards. Kept deliberately small — it's a thumbnail,
// not a document. Enforced on the buffer in the controller, since multer's
// own limit applies per-instance rather than per-field.
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
const IMAGE_MIMETYPES = ["image/jpeg", "image/png", "image/webp"];
const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];

// Two independent checks, since either one alone can be spoofed/renamed:
// the browser-reported MIME type, and the file's own extension.
const isPdf = (file) =>
  file.mimetype === "application/pdf" && path.extname(file.originalname || "").toLowerCase() === ".pdf";

const isImage = (file) =>
  IMAGE_MIMETYPES.includes(file.mimetype) &&
  IMAGE_EXTENSIONS.includes(path.extname(file.originalname || "").toLowerCase());

const fileFilter = (req, file, cb) => {
  if (!isPdf(file)) {
    return cb(new Error("Only PDF files are allowed."), false);
  }
  return cb(null, true);
};

// Field-aware filter for the study-material form, which carries a PDF plus
// an optional cover image. Each field only accepts its own kind of file, so
// an image can never be smuggled in as the lesson PDF or vice versa.
const materialFileFilter = (req, file, cb) => {
  if (file.fieldname === "coverImage") {
    if (!isImage(file)) {
      return cb(new Error("The cover image must be a JPG, PNG or WEBP file."), false);
    }
    return cb(null, true);
  }

  if (file.fieldname === "pdf") {
    if (!isPdf(file)) {
      return cb(new Error("Only PDF files are allowed."), false);
    }
    return cb(null, true);
  }

  return cb(new Error(`Unexpected file field "${file.fieldname}".`), false);
};

const materialUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
});

// Shared multer error -> clean JSON translation. Without this a rejected
// file (wrong type/too large) falls through to Express's default HTML
// error page, which the frontend can't parse into a message.
const toJsonError = (res, err) => {
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ success: false, message: "That file is larger than the 25MB limit." });
  }
  return res.status(400).json({ success: false, message: err.message || "File upload failed." });
};

// Wraps materialUpload.single(fieldName). Used by the student-submission
// route, which uploads exactly one PDF and nothing else.
function handlePdfUpload(fieldName) {
  const single = materialUpload.single(fieldName);
  return (req, res, next) => {
    single(req, res, (err) => (err ? toJsonError(res, err) : next()));
  };
}

// Study-material form: one lesson PDF plus an optional cover image. Uses
// .fields() rather than .single(), so the controller reads req.files.pdf[0]
// / req.files.coverImage[0] instead of req.file. Both fields stay optional
// here so editing a material without re-uploading either file still works —
// the controller decides what is actually required for its own operation.
const materialFormUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter: materialFileFilter,
  limits: { fileSize: MAX_FILE_SIZE },
});

function handleMaterialUpload() {
  const fields = materialFormUpload.fields([
    { name: "pdf", maxCount: 1 },
    { name: "coverImage", maxCount: 1 },
  ]);
  return (req, res, next) => {
    fields(req, res, (err) => {
      if (err) return toJsonError(res, err);

      // Normalize to the single-file shape the controllers already expect,
      // so nothing downstream has to know .fields() was used.
      req.file = req.files?.pdf?.[0] || null;
      req.coverImageFile = req.files?.coverImage?.[0] || null;

      if (req.coverImageFile && req.coverImageFile.size > MAX_IMAGE_SIZE) {
        return res.status(400).json({
          success: false,
          message: `The cover image must be ${MAX_IMAGE_SIZE / (1024 * 1024)}MB or smaller.`,
        });
      }
      return next();
    });
  };
}

module.exports = materialUpload;
module.exports.handlePdfUpload = handlePdfUpload;
module.exports.handleMaterialUpload = handleMaterialUpload;
module.exports.MAX_IMAGE_SIZE = MAX_IMAGE_SIZE;
