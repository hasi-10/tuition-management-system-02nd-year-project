const mongoose = require("mongoose");

// Phase 4: persists the metadata for a recording already uploaded to
// YouTube (see controllers/youtubeController.js) so it survives a page
// refresh / new login instead of living only in the browser's local state.
// The video itself always lives on YouTube — this document never stores
// or re-uploads any video data.
const recordingSchema = new mongoose.Schema(
  {
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "teacher",
      required: true,
    },

    title: { type: String, required: true },
    description: { type: String, default: "" },

    subject: { type: String, required: true },
    grade: { type: String, required: true },
    classType: { type: String, default: null },

    // When the recorded class itself took place (teacher-entered) — not to
    // be confused with uploadedAt below, which is when this document was
    // created.
    classDate: { type: Date, required: true },

    youtubeVideoId: { type: String, required: true },
    youtubeVideoUrl: { type: String, required: true },
    youtubeThumbnail: { type: String, default: "" },

    duration: { type: String, default: "" },

    uploadStatus: { type: String, default: "READY" },
    visibility: { type: String, default: "UNLISTED" },

    uploadedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Recording", recordingSchema);
