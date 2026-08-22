const mongoose = require("mongoose");

// Tracks per-student view counts for the YouTube-based Recording model
// (models/Recording.js). Deliberately separate from models/RecordingView.js,
// which is the older ClassSession-based recording pipeline's own view
// tracker — that system streams video directly from our server, this one
// only ever opens an external youtube.com tab, so a "view" here means the
// student clicked Watch, not a confirmed playback. Same MAX_VIEWS = 3 rule
// as the older system, enforced server-side in controllers/recordingsController.js.
const recordingWatchSchema = new mongoose.Schema(
  {
    recordingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Recording",
      required: true,
    },

    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    viewCount: {
      type: Number,
      default: 0,
    },

    lastViewedAt: {
      type: Date,
    },

    // Extra views an admin has granted on top of the standard allowance, for a
    // student who used all 3 and needs the recording again.
    //
    // A GRANT rather than a reset on purpose: setting viewCount back to 0 would
    // erase how much the student had actually watched, so the records page
    // could no longer show it and repeated grants would be invisible. The
    // allowance is MAX_VIEWS + extraViewsGranted, viewCount only ever climbs,
    // and "watched 4 of 6" stays true and auditable.
    extraViewsGranted: {
      type: Number,
      default: 0,
    },

    // Every grant, so it is always answerable who re-opened a recording and
    // when. Append-only — nothing here is ever rewritten.
    grantHistory: [
      {
        views: { type: Number, required: true },
        grantedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        grantedAt: { type: Date, default: Date.now },
        note: { type: String, default: "" },
      },
    ],
  },
  {
    timestamps: true,
  }
);

recordingWatchSchema.index({ recordingId: 1, studentId: 1 }, { unique: true });

module.exports = mongoose.model("RecordingWatch", recordingWatchSchema);
