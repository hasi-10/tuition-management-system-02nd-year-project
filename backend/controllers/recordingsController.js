const mongoose = require("mongoose");
const Recording = require("../models/Recording");
const RecordingWatch = require("../models/RecordingWatch");
const Teacher = require("../models/Teacher/teacher");

// Phase 4: read/delete API for persisted recording metadata. Creation
// happens inline in controllers/youtubeController.js right after a
// successful YouTube upload — this file only ever reads or removes the
// Mongo document, it never touches YouTube or the upload flow itself.

// Student Recording Module: max watches per recording, same rule as the
// older ClassSession-based recording pipeline (models/RecordingView.js).
const MAX_VIEWS = 3;

// How many views this student is allowed on this recording: the standard
// allowance plus anything an admin has granted afterwards. One definition,
// used by the watch gate, the student list and the records page, so they can
// never disagree about whether someone is locked out.
const allowanceFor = (watch) => MAX_VIEWS + (watch?.extraViewsGranted || 0);

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Recordings are uploaded by the ADMIN on a teacher's behalf. A teacher may
// therefore only ever see the ones filed under their own teacher record — the
// scope is derived from the JWT here, never from a client-supplied teacherId,
// so a teacher cannot ask for someone else's list.
//
// An admin gets everything, which is what the admin management page needs.
const getAllRecordings = async (req, res) => {
  try {
    const query = {};

    if (req.user?.role === "teacher") {
      const teacher = await Teacher.findOne({ userId: req.user.id }).select({ _id: 1 }).lean();
      // No teacher record for this account means no recordings of their own.
      // Returning an empty list is correct; falling through to an unfiltered
      // find() would have shown them everybody's.
      if (!teacher) return res.json({ success: true, recordings: [] });
      query.teacherId = teacher._id;
    }

    const recordings = await Recording.find(query).sort({ uploadedAt: -1 });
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
      // The whole watch row is kept, not just the count, so each recording's
      // own allowance (which an admin may have raised) is available below.
      viewsByRecording = Object.fromEntries(watches.map((w) => [w.recordingId.toString(), w]));
    }

    const enriched = recordings.map((r) => {
      const watch = viewsByRecording[r._id.toString()];
      const viewCount = watch?.viewCount || 0;
      const maxViews = allowanceFor(watch);
      return {
        ...r,
        teacherName: r.teacherId?.name || "",
        viewCount,
        maxViews,
        viewsRemaining: Math.max(0, maxViews - viewCount),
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

    // Checked against the ALLOWANCE, not the raw limit, so a student an admin
    // has re-granted access to can watch again without their history being
    // wiped.
    if (watch && watch.viewCount >= allowanceFor(watch)) {
      return res.status(403).json({
        success: false,
        message: `You've already watched this recording ${allowanceFor(watch)} times. Ask your admin to re-open it if you need it again.`,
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
      maxViews: allowanceFor(watch),
      viewsRemaining: Math.max(0, allowanceFor(watch) - watch.viewCount),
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

// =========================
// WATCH RECORDS (admin)
//
// One row per student-per-recording: who watched what, how many times, when,
// and whether they have hit their limit. This is the data behind the Recording
// Records page.
//
// Built from RecordingWatch, which only gains a row once a student actually
// watches something — a student who never opened a recording has nothing to
// report, which is why this is a watch log rather than a full cross-join of
// every student against every recording.
// =========================
const getWatchRecords = async (req, res) => {
  try {
    const watches = await RecordingWatch.find({})
      .populate("studentId", "name email")
      .sort({ lastViewedAt: -1, updatedAt: -1 })
      .lean();

    // Recordings and teachers are resolved in two batch queries rather than a
    // populate-per-row, so the page stays a handful of round trips.
    const recordingIds = [...new Set(watches.map((w) => String(w.recordingId)))];
    const recordings = await Recording.find({ _id: { $in: recordingIds } })
      .populate("teacherId", "name subject")
      .lean();
    const byRecording = Object.fromEntries(recordings.map((r) => [String(r._id), r]));

    const rows = watches
      // A watch row whose recording has since been deleted has nothing left to
      // describe, so it is skipped rather than rendered as a blank line.
      .filter((w) => byRecording[String(w.recordingId)])
      .map((w) => {
        const rec = byRecording[String(w.recordingId)];
        const maxViews = allowanceFor(w);
        return {
          _id: w._id,
          recordingId: rec._id,
          recordingTitle: rec.title,
          subject: rec.subject,
          grade: rec.grade,
          classType: rec.classType || null,
          classDate: rec.classDate,
          youtubeVideoId: rec.youtubeVideoId,

          teacherId: rec.teacherId?._id || rec.teacherId || null,
          teacherName: rec.teacherId?.name || "Unknown teacher",

          studentId: w.studentId?._id || w.studentId,
          studentName: w.studentId?.name || "Unknown student",
          studentEmail: w.studentId?.email || "",

          viewCount: w.viewCount,
          maxViews,
          viewsRemaining: Math.max(0, maxViews - w.viewCount),
          limitReached: w.viewCount >= maxViews,
          extraViewsGranted: w.extraViewsGranted || 0,
          grantCount: (w.grantHistory || []).length,
          lastGrantedAt: (w.grantHistory || []).slice(-1)[0]?.grantedAt || null,
          lastViewedAt: w.lastViewedAt || null,
          firstViewedAt: w.createdAt || null,
        };
      });

    res.json({
      success: true,
      defaultMaxViews: MAX_VIEWS,
      records: rows,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =========================
// GRANT MORE VIEWS (admin) — "give access again"
//
// Raises this student's allowance for this ONE recording. viewCount is left
// alone on purpose: the point is to re-open access without erasing how much
// they already watched, so the records page can still show "watched 4 of 6"
// and every grant stays visible in grantHistory.
// =========================
const grantExtraViews = async (req, res) => {
  try {
    const { recordingId, studentId } = req.params;
    const requested = Number(req.body?.views);

    // Defaults to a fresh standard allowance, which is what "give access
    // again" means in practice. Bounded so a typo cannot hand out thousands.
    const views = Number.isFinite(requested) && requested > 0 ? Math.min(Math.floor(requested), 20) : MAX_VIEWS;

    if (!mongoose.Types.ObjectId.isValid(recordingId) || !mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({ success: false, message: "That is not a valid id." });
    }

    const recording = await Recording.findById(recordingId).lean();
    if (!recording) {
      return res.status(404).json({ success: false, message: "Recording not found" });
    }

    // upsert: a student may be granted access before they have ever watched
    // (e.g. re-opening something they were locked out of on another device),
    // in which case there is no watch row yet.
    const watch = await RecordingWatch.findOneAndUpdate(
      { recordingId, studentId },
      {
        $inc: { extraViewsGranted: views },
        $push: {
          grantHistory: {
            views,
            grantedBy: req.user?.id,
            grantedAt: new Date(),
            note: String(req.body?.note || "").slice(0, 200),
          },
        },
        $setOnInsert: { viewCount: 0 },
      },
      { new: true, upsert: true }
    );

    const maxViews = allowanceFor(watch);
    res.json({
      success: true,
      message: `Access re-opened — ${views} more view${views === 1 ? "" : "s"} granted.`,
      data: {
        viewCount: watch.viewCount,
        maxViews,
        viewsRemaining: Math.max(0, maxViews - watch.viewCount),
        extraViewsGranted: watch.extraViewsGranted,
      },
    });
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
  getWatchRecords,
  grantExtraViews,
};
