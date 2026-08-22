const express = require("express");
const router = express.Router();

const recordingsUpload = require("../middleware/recordingsUpload");
const { requireAuth, requireRole } = require("../middleware/auth");
const { connectYoutube, oauth2Callback, uploadToYoutube, getYoutubeStatus } = require("../controllers/youtubeController");

// Publishing a class recording to YouTube is now an ADMIN-ONLY action.
// Teachers no longer upload; they only view the recordings the admin has
// added for them (see getAllRecordings in controllers/recordingsController.js,
// which scopes a teacher to their own).
//
// connectYoutube starts the OAuth consent flow that grants this server
// permission to publish to the channel, so it is admin-only for the same
// reason — it is the act of granting the upload capability.
router.get("/connect", requireAuth, requireRole("admin"), connectYoutube);

// The OAuth callback is hit by GOOGLE, not by a logged-in browser session, so
// it cannot carry a JWT and is deliberately left open — exactly as before.
router.get("/oauth2callback", oauth2Callback);

// Read-only "is the channel connected?" boolean. Left as it was: it exposes no
// credential, and the teacher view still reads it to explain why a recording
// list may be empty.
router.get("/status", getYoutubeStatus);

const handleVideoUpload = recordingsUpload.fields([
  { name: "video", maxCount: 1 },
  { name: "thumbnail", maxCount: 1 },
]);

// Wraps multer so file-type/size errors (thrown before the controller ever
// runs) still come back as the same JSON shape the frontend expects, instead
// of Express's default HTML error page — same pattern as recordingUploadRoutes.js.
// ADMIN ONLY. The role check is placed BEFORE the multipart parser so an
// unauthorized request is rejected before a single byte of video is read —
// this endpoint previously had no authentication at all, which meant anyone
// who knew the URL could publish to the channel.
router.post("/upload", requireAuth, requireRole("admin"), (req, res, next) => {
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
