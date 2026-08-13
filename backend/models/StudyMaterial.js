const mongoose = require("mongoose");

// One row per uploaded lesson PDF. The PDF itself (pdfUrl) is the single
// source of truth for both the soft copy (student view/download) and,
// when hasPrintedVersion is true, what a printed-copy request is for —
// teachers never upload a second file for printing.
const studyMaterialSchema = new mongoose.Schema(
  {
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },

    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Teacher",
      required: true,
    },

    // Denormalized from Course at upload time — same convention already
    // used by Payment/Quiz/Submission, so every material list/filter
    // reads straight off this collection without a populate("courseId").
    subject: {
      type: String,
      required: true,
    },

    grade: {
      type: String,
      required: true,
    },

    classType: {
      type: String,
      enum: ["Theory", "Revision", "Paper Class", null],
      default: null,
    },

    lessonTitle: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
    },

    pdfUrl: {
      type: String,
      required: true,
    },

    fileName: {
      type: String,
      default: "",
    },

    uploadedDate: {
      type: Date,
      default: Date.now,
    },

    hasPrintedVersion: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("StudyMaterial", studyMaterialSchema);
