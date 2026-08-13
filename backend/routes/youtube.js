const express = require("express");
const router = express.Router();

const recordingsUpload = require("../middleware/recordingsUpload");
const { connectYoutube, oauth2Callback, uploadToYoutube, getYoutubeStatus } = require("../controllers/youtubeController");

router.get("/connect", connectYoutube);
router.get("/oauth2callback", oauth2Callback);
router.get("/status", getYoutubeStatus);

const handleVideoUpload = recordingsUpload.fields([
  { name: "video", maxCount: 1 },
  { name: "thumbnail", maxCount: 1 },
]);

// Wraps multer so file-type/size errors (thrown before the controller ever
// runs) still come back as the same JSON shape the frontend expects, instead
// of Express's default HTML error page — same pattern as recordingUploadRoutes.js.
router.post("/upload", (req, res, next) => {
  handleVideoUpload(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        success: false,
        message: err.message || "Upload failed",
      });
    }
    next();
  });
}, uploadToYoutube);

module.exports = router;
