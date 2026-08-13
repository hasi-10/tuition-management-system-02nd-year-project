const mongoose = require("mongoose");

// One row per student per session, created only when the student actually
// joins (see routes/sessionRoutes.js). Absence is just the lack of a row —
// there is no "Absent" status to maintain separately.
const attendanceSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ClassSession",
      required: true,
    },

    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // denormalized so attendance-percentage queries don't need to hop
    // through ClassSession to find the course
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },

    joinedAt: {
      type: Date,
      default: Date.now,
    },

    leftAt: {
      type: Date,
      default: null,
    },

    // Set in leaveSession once leftAt is known — (leftAt - joinedAt) in
    // whole minutes. Stays null until the student leaves.
    durationMinutes: {
      type: Number,
      default: null,
    },

    // TODO: "Absent" is not generated automatically yet. Nothing currently
    // creates an Attendance row for an enrolled student who never joined —
    // this enum value exists for when that's implemented (either a
    // scheduled sweep after a session ends, or computed at read time by
    // diffing Enrollment vs. Attendance, rather than stored here).
    status: {
      type: String,
      enum: ["Present", "Late", "Absent", "Left Early"],
      default: "Present",
    },

    // One entry per join/leave cycle for this student in this class —
    // session 1 is the first join, each rejoin after an earlier leave
    // appends another entry (see utils/attendanceHistory.js). joinedAt/
    // leftAt/durationMinutes above always mirror First Join / Final Leave /
    // Total Duration across this array, so every existing reader of those
    // flat fields keeps working unchanged; this array is purely additive.
    attendanceHistory: [
      {
        joinTime: { type: Date, required: true },
        leaveTime: { type: Date, default: null },
        durationMinutes: { type: Number, default: null },
      },
    ],

    // attendanceHistory.length - 1, kept denormalized for a cheap read.
    reconnectCount: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

attendanceSchema.index({ sessionId: 1, studentId: 1 }, { unique: true });

module.exports = mongoose.model("Attendance", attendanceSchema);
