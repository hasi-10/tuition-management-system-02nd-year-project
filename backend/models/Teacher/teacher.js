const mongoose = require("mongoose");

const teacherSchema = new mongoose.Schema({
  name: String,
  email: String,

  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
  },

  phone: String,

  dob: String,
  nic: String,
  address: String,

  subject: String,
  bio: String,
  grades: [String], // O/L grades this teacher teaches, e.g. ["6","10","11"]

  // A/L batches this teacher teaches, each with which class types they cover
  // for that batch, e.g. [{ batchYear: "2027", classTypes: ["Theory","Revision"] }]
  alBatches: [
    {
      batchYear: String,
      classTypes: [String],
    },
  ],

  // Historical field: a bare filename in backend/uploads/. Kept and still
  // written so every existing reader keeps working unchanged.
  profileImage: { type: String, default: "" },

  // Google Drive metadata for the same photo — mirrors StudentProfile so both
  // roles resolve identically. Absent/local means "serve as before".
  profileImageFile: {
    storageProvider: { type: String, enum: ["local", "drive"], default: "local" },
    driveFileId: { type: String, default: "" },
    fileName: { type: String, default: "" },
    mimeType: { type: String, default: "" },
    fileSize: { type: Number, default: 0 },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    uploadedAt: { type: Date, default: null },
  },

  // Teacher notification preferences — stored on the existing Teacher
  // document rather than in a new model, mirroring how a student's live on
  // StudentProfile. Only keys backed by a real notification event are here:
  // a flag with nothing behind it would be a switch that silently does
  // nothing. Enforced in utils/notificationPreferences.js at the point the
  // notification is created.
  //
  // Legacy teachers have no such subdocument at all — the enforcement helper
  // only ever looks for an explicit `false`, so missing reads as enabled and
  // existing teachers keep receiving everything.
  notificationPreferences: {
    // Suppresses teacher EMAILS only, never the in-app notification.
    emailNotifications: { type: Boolean, default: true },
    // "Upcoming class" reminder before one of this teacher's own classes
    // starts (ClassReminder).
    classReminders: { type: Boolean, default: true },
    // One of this teacher's classes was cancelled, rescheduled, or an extra
    // class was added (ClassCancelled / ClassRescheduled / General).
    classChanges: { type: Boolean, default: true },
    // "New Printed Material Request" — a student requests a printed copy of
    // one of this teacher's materials (PrintedMaterialRequested).
    materialRequests: { type: Boolean, default: true },
  },

  // Google Calendar OAuth — enables real Meet links for this teacher's
  // classes/sessions instead of the simulated fallback. Only the refresh
  // token is actually used to mint fresh access tokens per call; the
  // scheduling logic (sessionScheduler.js) reads this nested shape and is
  // intentionally left untouched.
  googleCalendar: {
    connected: { type: Boolean, default: false },
    refreshToken: { type: String, default: "" },
    email: { type: String, default: "" },
  },

  // Flat mirror of the fields above, kept in sync by the connect/disconnect
  // routes — used by the Teacher Profile page's connection UI.
  // googleAccessToken is a point-in-time snapshot only (it expires quickly);
  // googleRefreshToken/googleCalendar.refreshToken above are what's
  // actually used to mint fresh access tokens on demand.
  googleConnected: { type: Boolean, default: false },
  googleEmail: { type: String, default: "" },
  googleAccessToken: { type: String, default: "" },
  googleRefreshToken: { type: String, default: "" },

  schedule: [
    {
      day: String,
      time: String,
      grade: String,
      // only set when this schedule slot is an A/L class (grade holds a batch label)
      classType: String,
      fee: Number,
    },
  ],
});
module.exports = mongoose.model("teacher", teacherSchema);