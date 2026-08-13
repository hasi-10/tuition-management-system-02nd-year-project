const mongoose = require("mongoose");

// One row per (assessment, student) — a student's manually-entered mark
// for one physical assessment. Mirrors what Submission is for the Online
// Quiz module, but for marks a teacher/admin types in rather than a
// student submitting answers online.
const studentAssessmentSchema = new mongoose.Schema(
  {
    assessmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Assessment",
      required: true,
    },

    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    obtainedMarks: {
      type: Number,
      required: true,
    },

    remarks: {
      type: String,
      default: "",
    },

    // Both Teacher and Admin can enter/edit marks — records who last did.
    enteredBy: {
      role: { type: String, enum: ["teacher", "admin"], required: true },
      userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      name: { type: String, default: "" },
    },
  },
  {
    timestamps: true, // updatedAt tracks the last mark edit
  }
);

// One mark per student per assessment — re-saving the same pair updates
// it in place (see AssessmentController.saveMarks) instead of creating
// duplicates.
studentAssessmentSchema.index({ assessmentId: 1, studentId: 1 }, { unique: true });

module.exports = mongoose.model("StudentAssessment", studentAssessmentSchema);
