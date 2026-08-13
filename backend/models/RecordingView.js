const mongoose = require("mongoose");

// Enforces the "max 3 views per student per recording" rule. One row per
// student per session; viewCount is incremented (and checked) server-side
// right before streaming, never trusted from the client.
const recordingViewSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ClassSession",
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

recordingViewSchema.index({ sessionId: 1, studentId: 1 }, { unique: true });

module.exports = mongoose.model("RecordingView", recordingViewSchema);
