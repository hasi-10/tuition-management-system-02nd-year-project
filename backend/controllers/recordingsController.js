const Recording = require("../models/Recording");
const RecordingWatch = require("../models/RecordingWatch");

// Phase 4: read/delete API for persisted recording metadata. Creation
// happens inline in controllers/youtubeController.js right after a
// successful YouTube upload — this file only ever reads or removes the
// Mongo document, it never touches YouTube or the upload flow itself.

// Student Recording Module: max watches per recording, same rule as the
// older ClassSession-based recording pipeline (models/RecordingView.js).
const MAX_VIEWS = 3;

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getAllRecordings = async (req, res) => {
  try {
    const recordings = await Recording.find().sort({ uploadedAt: -1 });
    res.json({ success: true, recordings });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

const getRecordingById = async (req, res) => {
  try {
    const recording = await Recording.findById(req.params.id);

    if (!recording) {
      return res.status(404).json({ success: false, message: "Recording not found" });
    }

    res.json({ success: true, recording });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// Student Recording Module: recordings for exactly one course, matched by
// subject + grade + classType (never the full unfiltered list). subject is
// compared case-insensitively and trimmed since Teacher.subject is a free-
// typed field with no schema-level trim (confirmed real data has trailing
// whitespace like "Geography " / "English "), while grade/classType are
// written from the same shared label constants on both the Course and
// Recording side, so an exact match is safe for those two.
const getRecordingsForCourse = async (req, res) => {
  try {
    const { subject, grade, classType, studentId } = req.query;

    if (!subject || !grade) {
      return res.status(400).json({
        success: false,
        message: "subject and grade are required",
      });
    }

    const query = {
      // \s* on both sides tolerates stray leading/trailing whitespace in the
      // STORED value (Teacher.subject is free-typed with no schema trim —
      // real data includes values like "Geography "), not just the query input.
      subject: { $regex: new RegExp(`^\\s*${escapeRegex(subject.trim())}\\s*$`, "i") },
      grade: grade.trim(),
      classType: classType && classType.trim() ? classType.trim() : null,
    };

    const recordings = await Recording.find(query)
      .populate("teacherId", "name")
      .sort({ classDate: -1, uploadedAt: -1 })
      .lean();

    let viewsByRecording = {};
    if (studentId) {
      const watches = await RecordingWatch.find({
        studentId,
        recordingId: { $in: recordings.map((r) => r._id) },
      }).lean();
      viewsByRecording = Object.fromEntries(watches.map((w) => [w.recordingId.toString(), w.viewCount]));
    }

    const enriched = recordings.map((r) => {
      const viewCount = viewsByRecording[r._id.toString()] || 0;
      return {
        ...r,
        teacherName: r.teacherId?.name || "",
        viewCount,
        maxViews: MAX_VIEWS,
        viewsRemaining: Math.max(0, MAX_VIEWS - viewCount),
      };
    });

    res.json({ success: true, recordings: enriched });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// Records a "watch" (the student clicked Watch and is about to be sent to
// YouTube) and enforces the same 3-view cap used elsewhere in the app.
// Since playback happens on youtube.com, not our own server, a confirmed-
// playback count (like the streaming pipeline's Range-request trick) isn't
// possible here — counting on click is the honest equivalent for an
// external-link flow.
const watchRecording = async (req, res) => {
  try {
    const { id } = req.params;
    const { studentId } = req.body;

    if (!studentId) {
      return res.status(400).json({ success: false, message: "studentId is required" });
    }

    const recording = await Recording.findById(id);
    if (!recording) {
      return res.status(404).json({ success: false, message: "Recording not found" });
    }

    let watch = await RecordingWatch.findOne({ recordingId: id, studentId });

    if (watch && watch.viewCount >= MAX_VIEWS) {
      return res.status(403).json({
        success: false,
        message: `You've already watched this recording ${MAX_VIEWS} times.`,
        viewsRemaining: 0,
      });
    }

    if (watch) {
      watch.viewCount += 1;
      watch.lastViewedAt = new Date();
      await watch.save();
    } else {
      watch = await RecordingWatch.create({
        recordingId: id,
        studentId,
        viewCount: 1,
        lastViewedAt: new Date(),
      });
    }

    res.json({
      success: true,
      videoUrl: recording.youtubeVideoUrl,
      viewCount: watch.viewCount,
      viewsRemaining: Math.max(0, MAX_VIEWS - watch.viewCount),
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

const deleteRecording = async (req, res) => {
  try {
    const recording = await Recording.findByIdAndDelete(req.params.id);

    if (!recording) {
      return res.status(404).json({ success: false, message: "Recording not found" });
    }

    // Only the MongoDB document is removed here — the underlying YouTube
    // video is intentionally left untouched (a later phase handles that).
    res.json({ success: true, message: "Recording deleted", recording });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getAllRecordings,
  getRecordingById,
  deleteRecording,
  getRecordingsForCourse,
  watchRecording,
};
