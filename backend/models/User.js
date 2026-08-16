const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({

  name: {
    type: String,
    required: true,
  },

  dob: {
    type: String,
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
  subject: {
  type: String,
  default: "",
},

grades: [
  {
    type: String,
  },
],

  password: {
    type: String,
    required: true,
  },

  role: {
    type: String,
    enum: ["student", "teacher", "admin"],
    default: "student",
  },

  // ADMIN notification preferences. Kept here rather than in a new model
  // because the User document IS the admin's record — admins have no profile
  // collection of their own (students use StudentProfile, teachers use
  // Teacher, and both keep their preferences there).
  //
  // Only consulted for role: "admin". A student's or teacher's preferences are
  // read from their own profile document exactly as before, so this field is
  // ignored for them.
  //
  // Only keys backed by a real admin notification event live here. Enforced in
  // utils/notificationPreferences.js at the point the notification is created.
  // A missing subdocument (every admin predates this) reads as enabled.
  notificationPreferences: {
    // "New Printed Material Request" — a student requests a printed copy of a
    // study material (PrintedMaterialRequested).
    materialRequests: { type: Boolean, default: true },
  },

});

module.exports = mongoose.model("User", userSchema);