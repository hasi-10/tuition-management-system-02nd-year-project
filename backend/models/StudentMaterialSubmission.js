const mongoose = require("mongoose");

// A student's uploaded handwritten-work PDF for a specific StudyMaterial —
// deliberately NOT the Quiz Submission model (backend/models/Submission.js),
// which is auto-scored and quiz-specific. This is a plain file upload with
// no scoring, one row per (student, studyMaterial) upload.
const studentMaterialSubmissionSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Denormalized at submission time — same convention already used by
    // Submission/StudyMaterial/MaterialRequest, so list views never need
    // a populate() chain just to show a name.
    studentName: {
      type: String,
      default: "",
    },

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

    studyMaterialId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudyMaterial",
      required: true,
    },

    // Denormalized from the StudyMaterial/Course at submission time.
    materialTitle: {
      type: String,
      default: "",
    },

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

    // Legacy local-disk pointer — see StudyMaterial.js for the same
    // storageProvider convention; defaults keep every existing document
    // behaving exactly as it did before this migration.
    fileUrl: {
      type: String,
      required: true,
    },

    fileName: {
      type: String,
      default: "",
    },

    storageProvider: {
      type: String,
      // Only these two exist. "local" = backend/uploads/ (being migrated away),
      // "drive" = Google Drive, the target for every uploaded file.
      enum: ["local", "drive"],
      default: "local",
    },

    // The Google Drive file ID — see StudyMaterial.js for the full
    // explanation of these four fields; a student submission is stored
    // exactly the same way a teacher's study material is.
    driveFileId: {
      type: String,
      default: "",
    },

    storageKey: {
      type: String,
      default: "",
    },

    storageBucket: {
      type: String,
      default: "",
    },

    originalFileName: {
      type: String,
      default: "",
    },

    // The name the file had in backend/uploads/ before Phase 6 moved it to
    // Drive. Recorded because fileUrl doubles as the storage pointer and is
    // repointed at the Drive id on migration (exactly as a fresh Drive upload
    // leaves it) — this keeps the untouched local backup findable. Empty for
    // records that were never local.
    localFileName: {
      type: String,
      default: "",
    },

    mimeType: {
      type: String,
      default: "application/pdf",
    },

    fileSize: {
      type: Number,
      default: 0,
    },

    // Room to grow (e.g. "Reviewed") without a schema change — every
    // upload starts here, no separate review workflow exists yet.
    status: {
      type: String,
      enum: ["Submitted"],
      default: "Submitted",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("StudentMaterialSubmission", studentMaterialSubmissionSchema);
