const path = require("path");
const multer = require("multer");

// Shared multer configuration for every category that stores to Google Drive.
//
// Always multer.memoryStorage(): the bytes go straight from the request to
// googleDriveService, so nothing new is ever written to backend/uploads/.
// The existing diskStorage middleware (middleware/upload.js, and the inline
// ones in routes/payment.js and routes/teacherRequestRoutes.js) are left in
// place for any route not yet migrated.
//
// VALIDATION — two independent checks, because either alone is weak: the
// browser-reported MIME type (trivially spoofed) and the file's own extension
// (trivially renamed). Both must agree, and the size limit is enforced by
// multer itself before the whole file is ever buffered.

const IMAGE_MIMETYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"];

const PDF_MIMETYPES = ["application/pdf"];
const PDF_EXTENSIONS = [".pdf"];

const DOC_MIMETYPES = [
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const DOC_EXTENSIONS = [".doc", ".docx"];

const GROUPS = {
  image: { mimes: IMAGE_MIMETYPES, exts: IMAGE_EXTENSIONS, label: "JPG, PNG, WEBP, GIF or AVIF image" },
  pdf: { mimes: PDF_MIMETYPES, exts: PDF_EXTENSIONS, label: "PDF" },
  doc: { mimes: DOC_MIMETYPES, exts: DOC_EXTENSIONS, label: "DOC or DOCX document" },
};

/**
 * Builds a single-file upload handler.
 *
 * @param field    the multipart field name
 * @param allow    which GROUPS are acceptable, e.g. ["image", "pdf"]
 * @param maxSize  bytes
 * @param required 404-style guard is left to the route; when false, a request
 *                 with no file simply passes through with req.file undefined.
 */
function singleFileUpload({ field, allow = ["image"], maxSize = 5 * 1024 * 1024 }) {
  const mimes = allow.flatMap((g) => GROUPS[g].mimes);
  const exts = allow.flatMap((g) => GROUPS[g].exts);
  const label = allow.map((g) => GROUPS[g].label).join(" or ");

  const instance = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxSize, files: 1 },
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname || "").toLowerCase();
      if (!mimes.includes(file.mimetype) || !exts.includes(ext)) {
        return cb(new Error(`That file must be a ${label}.`), false);
      }
      return cb(null, true);
    },
  });

  const single = instance.single(field);

  return (req, res, next) => {
    single(req, res, (err) => {
      if (!err) return next();
      // Translated to JSON so the frontend can read a message; multer's raw
      // error would otherwise reach Express's default HTML error page.
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          success: false,
          message: `That file is larger than the ${Math.round(maxSize / (1024 * 1024))}MB limit.`,
        });
      }
      return res.status(400).json({ success: false, message: err.message || "File upload failed." });
    });
  };
}

module.exports = { singleFileUpload, GROUPS };
