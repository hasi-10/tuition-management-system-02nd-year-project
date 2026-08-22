const express = require("express");
const router = express.Router();

const recordingsUpload = require("../middleware/recordingsUpload");
const { requireAuth, requireRole } = require("../middleware/auth");
const { uploadRecording } = require("../controllers/recordingUploadController");

const handleUpload = recordingsUpload.fields([
  { name: "video", maxCount: 1 },
  { name: "thumbnail", maxCount: 1 },
]);

// Wraps multer so file-type/size errors (thrown before the controller ever
// runs) still come back as the same JSON shape the frontend expects, instead
// of Express's default HTML error page.
// ADMIN ONLY, same as the YouTube upload — uploading a recording is no longer
// a teacher capability. No frontend page calls this route (verified by grep);
// it is locked down rather than left as an unauthenticated way in.
// Checked before the multipart parser so nothing is buffered for a rejected
// caller.
router.post("/upload", requireAuth, requireRole("admin"), (req, res, next) => {
  handleUpload(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        success: false,
        message: err.message || "Upload failed",
      });
    }
    next();
  });
}, uploadRecording);

module.exports = router;
