const fs = require("fs");
const path = require("path");
const { google } = require("googleapis");
const {
  getYoutubeAuthUrl,
  getYoutubeTokensFromCode,
  getAuthorizedYoutubeClient,
} = require("../config/youtubeAuth");
const {
  setYoutubeTokens,
  getYoutubeTokens,
  isYoutubeConnected,
  wasCodeAlreadyExchanged,
  markCodeExchanged,
} = require("../utils/youtubeTokenStore");
const { isALBatch } = require("../utils/classLevels");
const Recording = require("../models/Recording");

const EDUCATION_CATEGORY_ID = "27";
// Points at the ADMIN recordings page: connecting the channel is an admin
// action now, so that is who is sitting in front of the browser when Google
// sends the user back.
const FRONTEND_SUCCESS_REDIRECT = "http://localhost:3000/admin-class-recordings?youtube=connected";

// Used whenever the teacher doesn't supply their own thumbnail. Never
// deleted by any cleanup path — only files multer actually wrote for a
// given request are temporary.
const DEFAULT_THUMBNAIL_PATH = path.join(__dirname, "..", "assets", "default-thumbnails", "default-recording-thumbnail.png");

const THUMBNAIL_MIME_TYPES = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

// Phase 3 Part 1: connect-only. No video upload, no MongoDB persistence —
// tokens are only logged to confirm the OAuth round-trip works end to end.
// Wiring these tokens to a teacher record is a later phase.
// Returns the Google consent URL as JSON rather than 302-redirecting to it.
//
// This route is admin-only now, so it is reached by an authenticated fetch
// (which carries the JWT) rather than by pointing the browser straight at it —
// a plain navigation cannot send an Authorization header, so a redirect here
// would only ever produce a 401. The admin page takes this url and navigates.
const connectYoutube = (req, res) => {
  console.log("[YouTube OAuth] CONNECT route reached");
  const authUrl = getYoutubeAuthUrl(req.query.teacherId || "");
  res.json({ success: true, url: authUrl });
};

// Lets the frontend verify the connection actually still exists on the
// server instead of trusting a client-side flag forever — the in-memory
// token store (see utils/youtubeTokenStore.js) resets on every backend
// restart, so a stale "connected" state in localStorage would otherwise
// keep showing a green button after the server has already forgotten it.
const getYoutubeStatus = (req, res) => {
  res.json({
    success: true,
    connected: isYoutubeConnected(),
  });
};

const oauth2Callback = async (req, res) => {
  console.log("[YouTube OAuth] CALLBACK reached");
  try {
    const { code } = req.query;
    console.log("[YouTube OAuth] Authorization code:", code);

    if (!code) {
      return res.status(400).json({
        success: false,
        message: "Missing authorization code",
      });
    }

    // TEMP DEBUG GUARD (see routes/youtube.js comment / conversation notes):
    // authorization codes are single-use. If this exact code was already
    // exchanged — e.g. the browser replays the landing URL (refresh,
    // back/forward cache, a retried navigation) — calling getToken(code)
    // again always throws invalid_grant. Recognize the replay and short-
    // circuit instead of re-exchanging.
    if (wasCodeAlreadyExchanged(code)) {
      console.log("[YouTube OAuth] Duplicate callback hit with an already-exchanged code — skipping re-exchange.");
      return res.redirect(FRONTEND_SUCCESS_REDIRECT);
    }

    console.log("[YouTube OAuth] Token exchange starting");
    const { accessToken, refreshToken } = await getYoutubeTokensFromCode(code);
    console.log("[YouTube OAuth] Token exchange completed");
    markCodeExchanged(code);

    console.log("=================================");
    console.log("YouTube access token:", accessToken);
    console.log("YouTube refresh token:", refreshToken);
    console.log("=================================");

    // In-memory only (see utils/youtubeTokenStore.js) — this is what lets
    // POST /api/youtube/upload authenticate on a later, separate request.
    setYoutubeTokens({ accessToken, refreshToken });

    res.redirect(FRONTEND_SUCCESS_REDIRECT);
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

const cleanupFile = (file) => {
  if (!file) return;
  fs.unlink(file.path, () => {});
};

// Sets the thumbnail on an already-created YouTube video — either the
// teacher's own uploaded image, or the system default when they didn't
// provide one. Must never fail the overall upload: any error here is
// logged and swallowed so the caller still returns success with the
// videoId/videoUrl it already has.
const setYoutubeThumbnail = async ({ auth, videoId, thumbnailPath }) => {
  try {
    const youtube = google.youtube({ version: "v3", auth });
    const ext = path.extname(thumbnailPath).toLowerCase();
    const mimeType = THUMBNAIL_MIME_TYPES[ext] || "image/png";

    await youtube.thumbnails.set({
      videoId,
      media: {
        mimeType,
        body: fs.createReadStream(thumbnailPath),
      },
    });

    console.log(`[YouTube] Thumbnail set for video ${videoId}`);
  } catch (err) {
    console.log(`[YouTube] Thumbnail upload failed for video ${videoId}:`, err.message);
  }
};

// Phase 3 Part 2: uploads the received video straight to YouTube (unlisted,
// Education category) using the tokens captured during the OAuth callback
// above. Nothing is written to MongoDB — this only returns the resulting
// videoId/videoUrl, exactly as scoped.
const uploadToYoutube = async (req, res) => {
  console.log("[YouTube OAuth] Upload endpoint reached");
  const video = req.files?.video?.[0];
  const customThumbnail = req.files?.thumbnail?.[0];

  try {
    const currentTokens = getYoutubeTokens();
    console.log("[YouTube OAuth] Current refresh token:", currentTokens?.refreshToken);
    console.log("[YouTube OAuth] Current access token:", currentTokens?.accessToken);

    const { title, description, subject, grade, class: classType, teacherId, classDate } = req.body;

    const errors = {};
    if (!video) errors.video = "Video file is required.";
    if (!title || !title.trim()) errors.title = "Title is required.";
    if (!subject || !subject.trim()) errors.subject = "Subject is required.";
    if (!grade || !grade.trim()) errors.grade = "Grade is required.";
    if (isALBatch(grade) && (!classType || !classType.trim())) {
      errors.class = "Class is required.";
    }
    if (!teacherId) errors.teacherId = "Teacher is required.";
    if (!classDate || isNaN(new Date(classDate).getTime())) {
      errors.classDate = "Class date and time are required.";
    }

    if (Object.keys(errors).length > 0) {
      cleanupFile(video);
      cleanupFile(customThumbnail);
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors,
      });
    }

    if (!isYoutubeConnected()) {
      cleanupFile(video);
      cleanupFile(customThumbnail);
      return res.status(401).json({
        success: false,
        message: "YouTube account not connected. Please connect your YouTube account first.",
      });
    }

    const { refreshToken } = getYoutubeTokens();
    const auth = getAuthorizedYoutubeClient(refreshToken);
    const youtube = google.youtube({ version: "v3", auth });

    const fileSize = fs.statSync(video.path).size;

    const response = await youtube.videos.insert(
      {
        part: ["snippet", "status"],
        requestBody: {
          snippet: {
            title,
            description: description || "",
            categoryId: EDUCATION_CATEGORY_ID,
            tags: [subject, grade, classType].filter(Boolean),
          },
          status: {
            privacyStatus: "unlisted",
          },
        },
        media: {
          body: fs.createReadStream(video.path),
        },
      },
      {
        onUploadProgress: (evt) => {
          const percent = fileSize ? Math.min(100, Math.round((evt.bytesRead / fileSize) * 100)) : 0;
          console.log(`YouTube upload progress: ${percent}%`);
        },
      }
    );

    cleanupFile(video);

    const videoId = response.data.id;
    const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const youtubeThumbnail =
      response.data.snippet?.thumbnails?.high?.url ||
      response.data.snippet?.thumbnails?.default?.url ||
      "";

    // Custom thumbnail if the teacher provided one, otherwise the system
    // default — either way this must never fail the overall upload (see
    // setYoutubeThumbnail's own try/catch).
    const thumbnailPath = customThumbnail ? customThumbnail.path : DEFAULT_THUMBNAIL_PATH;
    await setYoutubeThumbnail({ auth, videoId, thumbnailPath });
    cleanupFile(customThumbnail);

    // The video is already safely on YouTube at this point — a failure
    // saving its metadata must never look like the upload itself failed.
    let recording = null;
    try {
      recording = await Recording.create({
        teacherId,
        title,
        description: description || "",
        subject,
        grade,
        classType: classType || null,
        classDate: new Date(classDate),
        youtubeVideoId: videoId,
        youtubeVideoUrl: videoUrl,
        youtubeThumbnail,
      });
    } catch (err) {
      console.log("[Recording] Failed to save recording metadata:", err.message);
    }

    res.json({
      success: true,
      videoId,
      videoUrl,
      recording,
    });
  } catch (err) {
    console.log(err);
    cleanupFile(video);
    cleanupFile(customThumbnail);
    res.status(500).json({
      success: false,
      message: err.message || "YouTube upload failed",
    });
  }
};

module.exports = { connectYoutube, oauth2Callback, uploadToYoutube, getYoutubeStatus };
