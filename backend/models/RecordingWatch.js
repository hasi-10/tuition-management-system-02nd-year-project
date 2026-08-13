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
  },
  {
    timestamps: true,
  }
);

recordingWatchSchema.index({ recordingId: 1, studentId: 1 }, { unique: true });

module.exports = mongoose.model("RecordingWatch", recordingWatchSchema);
