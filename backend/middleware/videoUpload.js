const multer = require("multer");
const path = require("path");

// Separate from middleware/upload.js (which is image-only, used for
// profile photos etc.) — recordings need video mimetypes and a real size
// limit. Kept in the same flat uploads/ folder as everything else in this
// app rather than a new subfolder, prefixed so they're identifiable.
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },

  filename: function (req, file, cb) {
    cb(null, `recording-${Date.now()}${path.extname(file.originalname)}`);
  },
});

const ALLOWED_MIMETYPES = ["video/mp4", "video/quicktime", "video/x-msvideo", "video/webm"];

const fileFilter = (req, file, cb) => {
  if (ALLOWED_MIMETYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error("Only video files (mp4, mov, avi, webm) are allowed"), false);
  }
};

const videoUpload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024 * 1024, // 2GB, matching the limit already advertised in TeacherUploadRecording.js's UI
  },
});

module.exports = videoUpload;
