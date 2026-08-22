const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const { requireAuth, requireRole } = require("../middleware/auth");
const fileResolver = require("../utils/fileResolver");

const StudentProfile = require("../models/StudentProfile");
const Teacher = require("../models/Teacher/teacher");
const Payment = require("../models/Payment");
const TeacherRequest = require("../models/TeacherRequest");
const StudyMaterial = require("../models/StudyMaterial");

// Provider-agnostic file serving — the single place the frontend asks for a
// stored file, by RECORD rather than by filename.
//
// Each route looks the record up, asks utils/fileResolver where its file
// actually lives ("local" = backend/uploads/, "drive" = Google Drive), and
// streams the bytes back. That is what removes the frontend's dependency on
// a local filename and on a hardcoded localhost URL, and it is why migrating
// a category later needs no frontend change at all: only the stored
// storageProvider/driveFileId change, and these routes follow.
//
// ADDITIVE: the static /uploads mounts in server.js are untouched, so any page
// or link not yet converted keeps working exactly as before.
//
// AUTHORIZATION — deliberately matched to what each file type is TODAY:
//
//   profile photos     open   — already served with no auth via /uploads, and
//                               rendered in <img> tags that cannot carry a JWT.
//                               Keeping parity avoids breaking every avatar.
//   material covers    open   — same; a lesson cover thumbnail is not private.
//   request attachments open  — same as today. Tightening these needs the
//                               blob-fetch pattern and is a follow-up, not a
//                               silent behaviour change in this phase.
//   payment slips      ADMIN/TEACHER + JWT — the one place this phase tightens.
//                               Slips are financial documents and were
//                               previously readable by anyone who knew the
//                               filename. The frontend fetches them with its
//                               JWT and renders the bytes as a blob.
//
// Study materials and written answers are NOT re-exposed here: they already
// have their own download routes carrying course/payment authorization
// (requireActiveCourseAccess), and those are left exactly as they are.

/**
 * Turns a record into a fileResolver locator.
 *
 * Every migrated category stores the same two things: the historical bare
 * filename (still written, so nothing that reads it breaks) and an optional
 * metadata block holding the Drive id. Drive wins when it is populated;
 * otherwise the local filename is used, which is why an un-migrated record
 * keeps serving from backend/uploads/ with no special-casing.
 *
 * @param legacyKey field holding the old local filename, e.g. "profileImage"
 * @param metaKey   field holding the Drive metadata, e.g. "profileImageFile"
 * @returns a locator, or null when the record has no file at all
 */
function locatorFor(doc, legacyKey, metaKey) {
  const meta = doc?.[metaKey];
  if (meta?.storageProvider === "drive" && meta.driveFileId) {
    return {
      provider: "drive",
      driveFileId: meta.driveFileId,
      fileName: meta.fileName,
      mimeType: meta.mimeType,
    };
  }
  const local = doc?.[legacyKey];
  if (!local) return null;
  return { provider: "local", localFileName: local, fileName: local };
}

/**
 * Guards a route param that will be used in a Mongoose id query.
 *
 * Without this, anything that is not an ObjectId (including a path-traversal
 * attempt like "..%2F..%2F.env") reached the query and produced a CastError,
 * which surfaced as a 500. A malformed id is a bad request, so it answers 400.
 */
function badId(res, id) {
  if (mongoose.Types.ObjectId.isValid(id)) return false;
  res.status(400).json({ success: false, message: "That is not a valid id." });
  return true;
}

/** Shared response writer. `download` forces a save dialog instead of inline. */
function sendFile(res, file, { download = false } = {}) {
  res.setHeader("Content-Type", file.mimeType || "application/octet-stream");
  res.setHeader("Content-Length", file.buffer.length);
  res.setHeader(
    "Content-Disposition",
    `${download ? "attachment" : "inline"}; filename="${encodeURIComponent(file.fileName || "file")}"`
  );
  return res.send(file.buffer);
}

/** Shared error handler — a missing file is a 404, not a 500. */
function sendError(res, err, label) {
  console.log(`[files/${label}]`, err.message);
  return res
    .status(err.statusCode || 500)
    .json({ success: false, message: err.message || "Could not load that file." });
}

// ---------------------------------------------------------- profile photos
// GET /api/files/profile-photo/:role/:id
//
// :id may be EITHER the User id or the profile document's own _id. Both are
// accepted because a number of existing StudentProfile documents have no
// userId field at all (they predate it), and a frontend list often holds only
// the profile's _id — keying on userId alone left those photos unreachable.
// Matching on both is safe: they are ids in the same collection, and a profile
// photo is openly served either way.
router.get("/profile-photo/:role/:id", async (req, res) => {
  try {
    if (badId(res, req.params.id)) return;

    const role = req.params.role === "teacher" ? "teacher" : "student";
    const model = role === "teacher" ? Teacher : StudentProfile;

    const doc = await model
      .findOne(
        { $or: [{ userId: req.params.id }, { _id: req.params.id }] },
        { profileImage: 1, profileImageFile: 1 }
      )
      .lean();

    if (!doc) return res.status(404).json({ success: false, message: "No such user profile." });

    const locator = locatorFor(doc, "profileImage", "profileImageFile");
    if (!locator) {
      return res.status(404).json({ success: false, message: "This user has no profile photo." });
    }

    return sendFile(res, await fileResolver.readFile(locator));
  } catch (err) {
    return sendError(res, err, "profile-photo");
  }
});

// --------------------------------------------------- study-material covers
// GET /api/files/study-material-cover/:materialId
router.get("/study-material-cover/:materialId", async (req, res) => {
  try {
    if (badId(res, req.params.materialId)) return;

    const doc = await StudyMaterial.findById(req.params.materialId, {
      coverImage: 1,
      coverImageFile: 1,
    }).lean();

    if (!doc) return res.status(404).json({ success: false, message: "No such study material." });

    const locator = locatorFor(doc, "coverImage", "coverImageFile");
    if (!locator) {
      return res.status(404).json({ success: false, message: "This material has no cover image." });
    }

    return sendFile(res, await fileResolver.readFile(locator));
  } catch (err) {
    return sendError(res, err, "study-material-cover");
  }
});

// ------------------------------------------------------ request attachments
// GET /api/files/request-attachment/:requestId
router.get("/request-attachment/:requestId", async (req, res) => {
  try {
    if (badId(res, req.params.requestId)) return;

    const doc = await TeacherRequest.findById(req.params.requestId, {
      attachment: 1,
      attachmentFile: 1,
    }).lean();

    if (!doc) return res.status(404).json({ success: false, message: "No such request." });

    const locator = locatorFor(doc, "attachment", "attachmentFile");
    if (!locator) {
      return res.status(404).json({ success: false, message: "This request has no attachment." });
    }

    return sendFile(res, await fileResolver.readFile(locator));
  } catch (err) {
    return sendError(res, err, "request-attachment");
  }
});

// ----------------------------------------------------------- payment slips
// GET /api/files/payment-slip/:paymentId   (admin or teacher, JWT required)
//
// The only route here that tightens access. Both roles can already see slips
// in the UI (Admin Payments, Teacher Payments), so this matches the existing
// authorization model rather than inventing a new one.
router.get(
  "/payment-slip/:paymentId",
  requireAuth,
  requireRole("admin", "teacher"),
  async (req, res) => {
    try {
      if (badId(res, req.params.paymentId)) return;

      const doc = await Payment.findById(req.params.paymentId, {
        slipImage: 1,
        slipFile: 1,
      }).lean();

      if (!doc) return res.status(404).json({ success: false, message: "No such payment." });

      const locator = locatorFor(doc, "slipImage", "slipFile");
      if (!locator) {
        return res.status(404).json({ success: false, message: "This payment has no bank slip." });
      }

      return sendFile(res, await fileResolver.readFile(locator));
    } catch (err) {
      return sendError(res, err, "payment-slip");
    }
  }
);

// ------------------------------------------------------------------ health
// GET /api/files/health — which storage backends are usable. Exposes no
// credential: only whether the Drive refresh token is configured.
router.get("/health", requireAuth, async (req, res) => {
  res.json({
    success: true,
    storage: {
      local: true, // backend/uploads/ is always available
      drive: Boolean(
        process.env.GOOGLE_CLIENT_ID &&
          process.env.GOOGLE_CLIENT_SECRET &&
          process.env.GOOGLE_DRIVE_REFRESH_TOKEN
      ),
    },
  });
});

module.exports = router;
