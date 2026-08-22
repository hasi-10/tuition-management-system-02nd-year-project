const mongoose = require("mongoose");

// Originally Teacher -> Admin only. Extended (additively — no existing
// field renamed) to also carry Student -> Admin and Student -> Teacher
// requests through this SAME collection, so there is still only one
// Request system, not several.
const REQUEST_TYPES = [
  // existing (Teacher -> Admin) — unchanged
  "Schedule Change",
  "Fee Request",
  "New Class Request",
  "Leave Request",
  "Study Material Approval",
  "Technical Support",
  "General Request",
  // new (Student -> Admin / Student -> Teacher)
  "Payment Issue",
  "Course Enrollment",
  "Class Issue",
  "Timetable Issue",
  "Technical Issue",
  "Certificate Request",
  "Study Material Request",
  "Other",
];

const PRIORITIES = ["Low", "Medium", "High"];

// "Replied" is the only new value — everything else is the existing
// status set, unchanged.
const STATUSES = ["Pending", "Under Review", "Replied", "Approved", "Rejected", "Completed"];

const teacherRequestSchema = new mongoose.Schema(
  {
    // ---- Existing fields — same name/type/ref as before. Relaxed from
    // required:true to optional only because a Student-authored request
    // has no teacher as its sender; every teacher-authored request still
    // always sets both, exactly as before. ----
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "teacher",
      default: null,
    },

    teacherName: {
      type: String,
      default: "",
    },

    requestType: {
      type: String,
      enum: REQUEST_TYPES,
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
    },

    priority: {
      type: String,
      enum: PRIORITIES,
      default: "Medium",
    },

    // Historical field: a bare filename in backend/uploads/. KEPT and still
    // written so every existing reader keeps working.
    attachment: {
      type: String,
      default: "",
    },

    // Google Drive metadata for the same attachment (Phase 4). Additive and
    // identically shaped to profileImageFile / slipFile / coverImageFile.
    // routes/fileRoutes.js already reads this block — it simply had nothing to
    // read until now.
    attachmentFile: require("../utils/driveStorage").driveFileSchema(mongoose),

    status: {
      type: String,
      enum: STATUSES,
      default: "Pending",
    },

    // Reused as the single general-purpose reply/response field for every
    // direction (Admin replying to Teacher, Admin replying to Student,
    // Teacher replying to Student) — not renamed, just no longer
    // exclusively "from admin" in practice.
    adminComment: {
      type: String,
      default: "",
    },

    // ---- New fields — who actually sent this request. Every existing
    // document implicitly reads as senderRole: "teacher" via the default,
    // matching reality (100% of requests before this were teacher-authored). ----
    senderRole: {
      type: String,
      enum: ["teacher", "student"],
      default: "teacher",
    },

    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    studentName: {
      type: String,
      default: "",
    },

    // ---- New fields — who this request is directed to. Every existing
    // document implicitly reads as recipientRole: "admin" via the
    // default, matching reality (Teacher -> Admin was the only direction). ----
    recipientRole: {
      type: String,
      enum: ["admin", "teacher"],
      default: "admin",
    },

    recipientTeacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "teacher",
      default: null,
    },

    recipientTeacherName: {
      type: String,
      default: "",
    },

    // ---- New — when/who last replied, alongside the existing adminComment. ----
    respondedAt: {
      type: Date,
      default: null,
    },

    respondedByRole: {
      type: String,
      enum: ["admin", "teacher", null],
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("TeacherRequest", teacherRequestSchema);
module.exports.REQUEST_TYPES = REQUEST_TYPES;
module.exports.PRIORITIES = PRIORITIES;
module.exports.STATUSES = STATUSES;
