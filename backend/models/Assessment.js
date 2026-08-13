const mongoose = require("mongoose");

// Manual Assessment module — physically-conducted assessments (a student
// never submits these online, unlike the existing Quiz module). Teachers
// and Admins both create these and enter marks by hand; this is purely
// additive to the Online Quiz system, never a replacement for it.
const ASSESSMENT_TYPES = [
  "Monthly Test",
  "Unit Test",
  "Assignment",
  "Physical Exam",
  "Paper Discussion",
  "Mock Exam",
  "Practical Test",
  "Revision Test",
];

const assessmentSchema = new mongoose.Schema(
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

    title: {
      type: String,
      required: true,
      trim: true,
    },

    assessmentType: {
      type: String,
      enum: ASSESSMENT_TYPES,
      required: true,
    },

    // Denormalized from Course at creation time — same convention already
    // used by Payment/Quiz/StudyMaterial, so results/filters never need a
    // populate("courseId") just to know the subject/grade.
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

    totalMarks: {
      type: Number,
      required: true,
    },

    assessmentDate: {
      type: Date,
      required: true,
    },

    // Derived from assessmentDate at save time (never trusted from the
    // client) — cached purely so Monthly/Yearly Performance can group
    // without re-deriving month/year from a Date on every query, same
    // spirit as Payment.paymentMonth/paymentYear.
    month: {
      type: String,
      required: true,
    },

    year: {
      type: Number,
      required: true,
    },

    description: {
      type: String,
      default: "",
    },

    // Both Teacher and Admin can create/edit/delete — this records which
    // one actually did, without needing two separate assessment models.
    createdBy: {
      role: { type: String, enum: ["teacher", "admin"], required: true },
      userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      name: { type: String, default: "" },
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Assessment", assessmentSchema);
module.exports.ASSESSMENT_TYPES = ASSESSMENT_TYPES;
