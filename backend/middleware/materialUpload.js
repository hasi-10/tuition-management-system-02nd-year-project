const path = require("path");
const multer = require("multer");

// Study Materials + Student Submissions upload middleware. Files are held
// in memory only (multer.memoryStorage) and never written to local disk —
// the controller that runs after this uploads req.file.buffer straight to
// Google Cloud Storage. This is what makes an uploaded PDF available from
// any machine running the backend, not just the one it was uploaded on.
const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB — generous for a lesson/handwritten PDF, not a video

// Two independent checks, since either one alone can be spoofed/renamed:
// the browser-reported MIME type, and the file's own extension.
const fileFilter = (req, file, cb) => {
  const isPdfMime = file.mimetype === "application/pdf";
  const isPdfExt = path.extname(file.originalname || "").toLowerCase() === ".pdf";

  if (!isPdfMime || !isPdfExt) {
    return cb(new Error("Only PDF files are allowed."), false);
  }
  return cb(null, true);
};

const materialUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
});

// Wraps materialUpload.single(fieldName) so a rejected file (wrong
// type/too large) or any other multer failure returns clean JSON instead
// of falling through to Express's default HTML error page. Routes use
// this instead of calling materialUpload.single(...) directly.
function handlePdfUpload(fieldName) {
  const single = materialUpload.single(fieldName);
  return (req, res, next) => {
    single(req, res, (err) => {
      if (!err) return next();
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ success: false, message: "That file is larger than the 25MB limit." });
      }
      return res.status(400).json({ success: false, message: err.message || "File upload failed." });
    });
  };
}

module.exports = materialUpload;
module.exports.handlePdfUpload = handlePdfUpload;
