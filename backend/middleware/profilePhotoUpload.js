const path = require("path");
const multer = require("multer");

// Profile-photo upload middleware — students and teachers both use this one.
//
// WHY THIS EXISTS SEPARATELY FROM middleware/upload.js
// middleware/upload.js writes to backend/uploads/ with multer.diskStorage, so
// every uploaded photo landed permanently on the local disk of whichever
// machine happened to run the backend. Profile photos now go to Google Drive,
// so the bytes are held in memory only (multer.memoryStorage) and handed
// straight to googleDriveService — nothing new is ever written to local disk.
//
// middleware/upload.js is deliberately LEFT IN PLACE and untouched: other
// routes still use it, and Phase 1 only covers profile photos.
//
// VALIDATION — three independent checks, because each alone is weak:
//   * the browser-reported MIME type   (trivially spoofed)
//   * the file's own extension         (trivially renamed)
//   * the byte size                    (enforced by multer's own limit)
// The first two must agree before a file is accepted.

const MAX_PHOTO_SIZE = 5 * 1024 * 1024; // 5MB — plenty for an avatar

// Kept deliberately wider than the old middleware/upload.js (which allowed
// only jpeg/png/jpg) because photos ALREADY in backend/uploads/ include .webp
// and .avif files; the migration has to be able to re-upload those, and it
// shares this allowlist so the two can never drift apart.
const PHOTO_MIMETYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
];

const PHOTO_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"];

/** Canonical extension for a MIME type, used to name the Drive file. */
const EXTENSION_BY_MIME = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/avif": ".avif",
};

const isPhoto = (file) =>
  PHOTO_MIMETYPES.includes(file.mimetype) &&
  PHOTO_EXTENSIONS.includes(path.extname(file.originalname || "").toLowerCase());

const photoFilter = (req, file, cb) => {
  if (!isPhoto(file)) {
    return cb(
      new Error("A profile photo must be a JPG, PNG, WEBP, GIF or AVIF image."),
      false
    );
  }
  return cb(null, true);
};

const profilePhotoUpload = multer({
  storage: multer.memoryStorage(),
  fileFilter: photoFilter,
  limits: { fileSize: MAX_PHOTO_SIZE, files: 1 },
});

/**
 * Wraps .single(field) and turns multer's errors into the JSON shape the
 * frontend already parses. Without this a rejected file falls through to
 * Express's default HTML error page, which no call site can read a message from.
 */
function handlePhotoUpload(fieldName = "profileImage") {
  const single = profilePhotoUpload.single(fieldName);
  return (req, res, next) => {
    single(req, res, (err) => {
      if (!err) return next();
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          success: false,
          message: `A profile photo must be ${MAX_PHOTO_SIZE / (1024 * 1024)}MB or smaller.`,
        });
      }
      return res.status(400).json({
        success: false,
        message: err.message || "Profile photo upload failed.",
      });
    });
  };
}

module.exports = {
  handlePhotoUpload,
  MAX_PHOTO_SIZE,
  PHOTO_MIMETYPES,
  PHOTO_EXTENSIONS,
  EXTENSION_BY_MIME,
};
