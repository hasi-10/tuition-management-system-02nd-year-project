const mongoose = require("mongoose");

const studentProfileSchema = new mongoose.Schema(
  {
    userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
},
    fullName: {
      type: String,
      required: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
    },

    phone: {
      type: String,
      default: "",
    },

    grade: {
      type: String,
      default: "",
    },

    // only set for A/L students (grade holds a batch label, e.g. "2027 A/L Batch")
    classType: {
      type: String,
      enum: ["Theory", "Revision", "Paper Class", null],
      default: null,
    },

    address: {
      type: String,
      default: "",
    },

    attendance: {
      type: Number,
      default: 0,
    },

    // Which notifications this student wants. Grouped in one subdocument so
    // adding a preference later needs no new top-level field. Every flag
    // defaults to true, so an existing profile that has never opened Settings
    // behaves exactly as it does today — opted in to everything.
    // Only preferences that an actual notification event honours live here.
    // Each one is enforced in backend/utils/notificationPreferences.js at the
    // point the notification is created — a flag with no event behind it would
    // be a setting that silently does nothing.
    notificationPreferences: {
      // General — suppresses the EMAIL only, never the in-app notification.
      emailNotifications: { type: Boolean, default: true },
      // Academic
      studyMaterialNotifications: { type: Boolean, default: true },
      // Classes
      classReminders: { type: Boolean, default: true },
      // Orders
      materialDeliveryNotifications: { type: Boolean, default: true },
      // System — class cancellations, reschedules and extra classes.
      systemAnnouncements: { type: Boolean, default: true },
    },

    profileImage: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model(
  "StudentProfile",
  studentProfileSchema
);