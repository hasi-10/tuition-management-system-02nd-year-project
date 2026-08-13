const fs = require("fs");
const path = require("path");
const multer = require("multer");

// Phase 2 of the Teacher Recording Module: a self-contained upload target,
// separate from middleware/upload.js (images only) and middleware/videoUpload.js
// (the real ClassSession recording pipeline, which writes to flat uploads/).
// Files here land in their own uploads/recordings/ folder and are not linked
// to any MongoDB document yet — that wiring is a later phase.
const UPLOAD_DIR = path.join(__dirname, "..", "uploads", "recordings");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, UPLOAD_DIR);
  },
  filename: function (req, file, cb) {
    const prefix = file.fieldname === "thumbnail" ? "thumbnail" : "recording";
    cb(null, `${prefix}-${Date.now()}${path.extname(file.originalname)}`);
  },
});

const VIDEO_MIMETYPES = ["video/mp4", "video/quicktime", "video/x-msvideo", "video/webm"];
const IMAGE_MIMETYPES = ["image/jpeg", "image/png", "image/jpg", "image/webp"];

const fileFilter = (req, file, cb) => {
  if (file.fieldname === "video") {
    if (VIDEO_MIMETYPES.includes(file.mimetype)) return cb(null, true);
    return cb(new Error("Only video files (mp4, mov, avi, webm) are allowed"), false);
  }

  if (file.fieldname === "thumbnail") {
    if (IMAGE_MIMETYPES.includes(file.mimetype)) return cb(null, true);
    return cb(new Error("Thumbnail must be an image file"), false);
  }

  cb(new Error("Unexpected field"), false);
};

const recordingsUpload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024 * 1024, // 2GB, matching the limit already advertised in the teacher upload UI
  },
});

module.exports = recordingsUpload;
