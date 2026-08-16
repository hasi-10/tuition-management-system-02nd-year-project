const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    // Kept exactly as-is for every existing student notification
    // (ClassCancelled/ClassReminder/ClassRescheduled) — GET
    // /api/notifications/:studentId still queries this field directly.
    // No longer `required` so a teacher/admin notification (recipientId
    // below) doesn't need a student — every pre-existing write path
    // already sets this, so nothing about them changes.
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    // Study Materials module — a teacher/admin recipient (e.g. "New
    // Printed Material Request"). Generic on purpose rather than adding
    // separate teacherId/adminId fields: recipientRole says which kind of
    // User document recipientId points at.
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    recipientRole: {
      type: String,
      enum: ["student", "teacher", "admin"],
      default: "student",
    },

    type: {
      type: String,
      enum: [
        "ClassCancelled",
        "ClassReminder",
        "ClassRescheduled",
        "General",
        "StudyMaterialUploaded",
        "PrintedMaterialRequested",
        "PrintedMaterialApproved",
        "PrintedMaterialRejected",
        "PrintedMaterialDispatched",
        "PrintedMaterialDelivered",
      ],
      default: "General",
    },

    // Student-side "dismissed from my list" flag. Separate from isRead:
    // reading a notification and clearing it off the panel are different
    // actions. Setting this NEVER deletes the document — the notification
    // stays in the collection as history, it is just filtered out of the
    // student's own list. Defaults to false so every notification created
    // before this field existed keeps behaving exactly as it did.
    dismissed: {
      type: Boolean,
      default: false,
    },

    title: {
      type: String,
      required: true,
    },

    message: {
      type: String,
      default: "",
    },

    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
    },

    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ClassSession",
    },

    // Study Materials module — optional refs, same pattern as sessionId
    // above, so a notification can deep-link back to the material/request
    // that triggered it without a new lookup table.
    materialId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StudyMaterial",
    },

    materialRequestId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MaterialRequest",
    },

    isRead: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Notification", notificationSchema);
