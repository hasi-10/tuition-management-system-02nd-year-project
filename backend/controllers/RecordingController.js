const fs = require("fs");
const path = require("path");
const { resolveLocalFile, streamFileToResponse } = require("../utils/localFileStream");
const ClassSession = require("../models/ClassSession");
const Enrollment = require("../models/Enrollment/enrollment");
const RecordingView = require("../models/RecordingView");
const { getActiveCourseIdSet } = require("../utils/paymentAccessService");

const MAX_VIEWS = 3;

const CONTENT_TYPES = {
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".avi": "video/x-msvideo",
  ".webm": "video/webm",
};

// =================================
// UPLOAD A RECORDING FOR A SESSION (teacher or admin — same endpoint,
// same controller, same model for both; see recordingRoutes.js for the
// role check). title/description are optional so the existing Teacher
// upload (which doesn't send them) keeps working unchanged.
//
// A new upload fully REPLACES the previous recording for that session —
// video file, title and description together — consistent with the
// existing "uploading a new file replaces the old recording" rule; this
// is never a partial merge of old metadata with a new file.
// =================================
const uploadRecording = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No video file uploaded",
      });
    }

    const session = await ClassSession.findById(req.params.id);

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Class session not found",
      });
    }

    session.recordingUrl = req.file.filename;
    session.recordingTitle = req.body.title || "";
    session.recordingDescription = req.body.description || "";
    await session.save();

    res.json({
      success: true,
      message: "Recording uploaded successfully",
      data: session,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =================================
// STREAM A RECORDING (student — max 3 views, no download)
// Access is gated on active enrollment; view count is checked/incremented
// server-side, never trusted from the client. Streamed (not statically
// served) with HTTP Range support so seeking works, and
// Content-Disposition: inline discourages the browser's download UI.
// =================================
const streamRecording = async (req, res) => {
  try {
    // Identity comes from the verified JWT, never the query string — the
    // ?studentId= param it used to read is caller-controlled, so it could
    // name any student and stream their course's recording.
    const studentId = req.user?.id;

    if (!studentId) {
      return res.status(401).json({
        success: false,
        message: "Sign in to watch this recording.",
      });
    }

    const session = await ClassSession.findById(req.params.id);

    if (!session || !session.recordingUrl) {
      return res.status(404).json({
        success: false,
        message: "Recording not found",
      });
    }

    // Membership check only — whether the access is still *current* is
    // decided by the payment gate on the route (requireActiveCourseAccess),
    // which computes it from the clock. Deliberately not filtered on
    // status: "Active" any more: that stored flag can lag behind reality in
    // both directions, and using it here could block a student whose
    // payment is genuinely valid.
    const enrollment = await Enrollment.findOne({
      studentId,
      courseId: session.courseId,
    });

    if (!enrollment) {
      return res.status(403).json({
        success: false,
        message: "You are not enrolled in this course.",
      });
    }

    const view = await RecordingView.findOne({ sessionId: session._id, studentId });

    if (view && view.viewCount >= MAX_VIEWS) {
      return res.status(403).json({
        success: false,
        message: `You've already watched this recording ${MAX_VIEWS} times.`,
      });
    }

    // Same guard as the study-material/submission downloads: a blank
    // recordingUrl would resolve to the uploads directory itself, pass an
    // existsSync check, and then crash the server with EISDIR when streamed.
    const filePath = resolveLocalFile(path.join(__dirname, "..", "uploads"), session.recordingUrl);

    if (!filePath) {
      return res.status(404).json({
        success: false,
        message: "Recording file missing on server",
      });
    }

    // Only count a "view" once per playback — a fresh request either has
    // no Range header or starts at byte 0; every subsequent seek/chunk
    // request during the same playback starts at a later byte and must
    // not increment the counter again.
    const range = req.headers.range;
    const isNewPlayback = !range || range.startsWith("bytes=0-");

    if (isNewPlayback) {
      if (view) {
        view.viewCount += 1;
        view.lastViewedAt = new Date();
        await view.save();
      } else {
        await RecordingView.create({
          sessionId: session._id,
          studentId,
          viewCount: 1,
          lastViewedAt: new Date(),
        });
      }
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const ext = path.extname(filePath).toLowerCase();
    const contentType = CONTENT_TYPES[ext] || "video/mp4";

    res.setHeader("Content-Disposition", "inline");
    res.setHeader("X-Content-Type-Options", "nosniff");

    if (range) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunkSize = end - start + 1;

      res.writeHead(206, {
        "Content-Range": `bytes ${start}-${end}/${fileSize}`,
        "Accept-Ranges": "bytes",
        "Content-Length": chunkSize,
        "Content-Type": contentType,
      });

      fs.createReadStream(filePath, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        "Content-Length": fileSize,
        "Content-Type": contentType,
        "Accept-Ranges": "bytes",
      });

      fs.createReadStream(filePath).pipe(res);
    }
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =================================
// LIST AVAILABLE RECORDINGS FOR A STUDENT (their enrolled courses only)
// =================================
const getRecordingsForStudent = async (req, res) => {
  try {
    // The :studentId in the URL is ignored for authorization — a student may
    // only ever list their own recordings. Teachers/admins keep the old
    // behaviour of being able to look up a specific student.
    const studentId = req.user?.role === "student" ? req.user.id : req.params.studentId;

    const enrollments = await Enrollment.find({ studentId }).populate("courseId");

    // Restricted to courses with a currently-active payment, computed from
    // the clock rather than read from Enrollment.status, so a course whose
    // month has ended drops out immediately even if nothing has swept it.
    const activeCourseIds = await getActiveCourseIdSet(studentId);

    const courseIds = enrollments
      .filter((e) => e.courseId && activeCourseIds.has(String(e.courseId._id)))
      .map((e) => e.courseId._id);

    const sessions = await ClassSession.find({
      courseId: { $in: courseIds },
      recordingUrl: { $ne: "" },
    })
      .populate("courseId")
      .sort({ date: -1 });

    const views = await RecordingView.find({
      studentId,
      sessionId: { $in: sessions.map((s) => s._id) },
    });

    const viewCountBySession = {};
    views.forEach((v) => {
      viewCountBySession[v.sessionId.toString()] = v.viewCount;
    });

    const recordings = sessions
      .filter((s) => s.courseId)
      .map((s) => {
        const viewCount = viewCountBySession[s._id.toString()] || 0;
        return {
          sessionId: s._id,
          subject: s.courseId.subject,
          grade: s.courseId.grade,
          classType: s.courseId.classType || null,
          teacher: s.courseId.teacherName,
          date: s.date,
          viewCount,
          viewsRemaining: Math.max(0, MAX_VIEWS - viewCount),
        };
      });

    res.json({
      success: true,
      data: recordings,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

module.exports = { uploadRecording, streamRecording, getRecordingsForStudent };
