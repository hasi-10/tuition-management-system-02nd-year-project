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

    // Legacy local-disk pointer (bare filename in backend/uploads/materials/)
    // — still required so old records keep validating, and still written
    // for new records (mirrors storageKey) for backward compatibility.
    // Which one is actually authoritative for view/download is decided by
    // storageProvider below, not by which of these fields is present.
    // Optional since printed-only materials exist: a teacher/admin can list
    // a physical handout on the Order Material page with just a title,
    // description and cover image, and no digital PDF at all. A material
    // that DOES have a PDF is unchanged — it still lives in Google Drive.
    pdfUrl: {
      type: String,
      default: "",
    },

    fileName: {
      type: String,
      default: "",
    },

    // storageProvider distinguishes pre-migration rows (files that only
    // ever existed on one machine's local disk) from rows whose real file
    // lives in Google Drive. Defaults to "local" so every existing
    // document, unmodified, keeps behaving exactly as it did before this
    // migration — nothing is silently reinterpreted.
    storageProvider: {
      type: String,
      enum: ["local", "drive"],
      default: "local",
    },

    // The Google Drive file ID — the authoritative pointer to the real
    // file, and the only value needed to fetch or delete it later. Only
    // meaningful when storageProvider === "drive".
    driveFileId: {
      type: String,
      default: "",
    },

    // Kept for traceability/debugging only: the human-readable logical
    // path the file was filed under in Drive, e.g.
    // "Study Materials/<teacherId>/<materialId>/<file>.pdf". Never used to
    // locate the file — driveFileId is. Also mirrored into the Drive
    // object's own appProperties.
    storageKey: {
      type: String,
      default: "",
    },

    // The Drive folder the file was placed in. Informational.
    storageBucket: {
      type: String,
      default: "",
    },

    originalFileName: {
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

    // Optional cover image for the Order Material cards. Deliberately NOT
    // stored in Google Drive: printed-material artwork uses the same local
    // uploads/ folder and public /uploads/<file> static route that teacher
    // profile photos already use. Only the DIGITAL lesson PDF above still
    // goes to Drive. Holds a bare filename; empty string means "no image",
    // so materials predating this field fall back to a generated tile.
    coverImage: {
      type: String,
      default: "",
    },

    // Optional price for a printed copy, shown on the Order Material card.
    // Display only — ordering is not wired into the payment module, so this
    // is what the student is told the printed copy costs, not a charge. 0
    // means "no price shown", which is what every existing material has.
    price: {
      type: Number,
      default: 0,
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
