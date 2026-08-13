const fs = require("fs");
const path = require("path");
const multer = require("multer");

// Study Materials module — a self-contained upload target, same pattern
// as middleware/recordingsUpload.js: its own uploads/materials/ folder,
// not mixed into the flat uploads/ used by middleware/upload.js (images)
// or middleware/videoUpload.js (class recordings).
const UPLOAD_DIR = path.join(__dirname, "..", "uploads", "materials");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, UPLOAD_DIR);
  },
  filename: function (req, file, cb) {
    cb(null, `material-${Date.now()}${path.extname(file.originalname)}`);
  },
});

// One uploaded PDF is the single source of truth for both the soft copy
// (view/download) and the printed copy a student can request — no
// separate file is ever uploaded for printing.
const fileFilter = (req, file, cb) => {
  if (file.mimetype === "application/pdf") return cb(null, true);
  return cb(new Error("Only PDF files are allowed"), false);
};

const materialUpload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 25 * 1024 * 1024, // 25MB — generous for a lesson PDF, not a video
  },
});

module.exports = materialUpload;
