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

  profileImage: { type: String, default: "" },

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