const mongoose = require("mongoose");

// A student's request for a PRINTED copy of an already-uploaded
// StudyMaterial. This single record IS the delivery order too, once
// approved — its own status field carries on through the delivery
// lifecycle instead of creating a second, duplicate "Delivery" collection
// (Pending/Approved are the request-review stages; In Transit onward are
// the delivery-tracking stages).
//
// "Pending" is the stored value for the initial requested state and is
// displayed to users as "Requested" — kept as-is rather than renamed, so no
// existing document has to be migrated.
//
// The visible pipeline is exactly:
//   Pending (Requested) -> Approved -> In Transit -> Delivered
// with Rejected as a separate terminal outcome from Pending.
const STATUSES = [
  "Pending",
  "Approved",
  "Rejected",
  "In Transit",
  "Delivered",
];

const materialRequestSchema = new mongoose.Schema(
  {
    studyMaterialId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudyMaterial",
      required: true,
    },

    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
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

    // Denormalized at request time — same convention as StudyMaterial/
    // Payment, so admin/teacher lists don't need a populate chain.
    lessonTitle: {
      type: String,
      required: true,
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
      default: null,
    },

    studentName: {
      type: String,
      required: true,
    },

    // Copied from the student's existing profile at request time — this
    // module doesn't introduce a separate address system.
    deliveryAddress: {
      type: String,
      default: "",
    },

    status: {
      type: String,
      enum: STATUSES,
      default: "Pending",
    },

    // "teacher" | "admin" — whoever actually approved/rejected it; either
    // may act on a request, matching the Teacher/Admin sections above.
    reviewedBy: {
      type: String,
      default: "",
    },

    rejectionReason: {
      type: String,
      default: "",
    },

    trackingNumber: {
      type: String,
      default: "",
    },

    // Stage timestamps. deliveredDate already existed; approvedDate and
    // dispatchedDate are added alongside it because the monthly delivery
    // report needs an "Approved on" and "In transit on" column and there was
    // nowhere else to read them from — updatedAt only ever holds the LAST
    // transition, not each one.
    //
    // Both are optional and default to null, so no migration is needed and
    // every existing request stays valid; they are simply blank on records
    // that changed status before this existed, and fill in from now on.
    approvedDate: {
      type: Date,
      default: null,
    },

    dispatchedDate: {
      type: Date,
      default: null,
    },

    deliveredDate: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("MaterialRequest", materialRequestSchema);
module.exports.STATUSES = STATUSES;
