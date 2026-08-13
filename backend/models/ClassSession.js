const mongoose = require("mongoose");

// A Course is a recurring weekly slot (day + time, no calendar date).
// ClassSession represents one dated occurrence of that slot — the thing
// attendance, recordings, cancellation, and reminders actually attach to.
const classSessionSchema = new mongoose.Schema(
  {
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },

    date: {
      type: Date,
      required: true,
    },

    // A session's own time — defaults to the course's recurring time when
    // auto-generated, but an ad-hoc extra class can set its own, different
    // from the course's regular slot. Empty string on legacy sessions
    // created before this field existed; callers fall back to the course's.
    startTime: {
      type: String,
      default: "",
    },

    endTime: {
      type: String,
      default: "",
    },

    // True for a manually-scheduled extra/make-up class, false for the
    // nightly-generated regular occurrence of the course's recurring slot.
    // Lets a course-level reschedule find and move only the regular one.
    isAdHoc: {
      type: Boolean,
      default: false,
    },

    status: {
      type: String,
      enum: ["Scheduled", "Cancelled", "Completed"],
      default: "Scheduled",
    },

    // copied from Course.meetingLink when the session is created; stays
    // stable across the session's lifetime even if the teacher later
    // reschedules the course (that regenerates future sessions, not this one)
    meetingLink: {
      type: String,
      default: "",
    },

    cancelReason: {
      type: String,
      default: "",
    },

    reminderSent: {
      type: Boolean,
      default: false,
    },

    recordingUrl: {
      type: String,
      default: "",
    },

    // Set alongside recordingUrl on every upload (Teacher or Admin) —
    // optional, default "" so existing uploads that don't send them
    // (e.g. the Teacher page today) keep working unchanged.
    recordingTitle: {
      type: String,
      default: "",
    },

    recordingDescription: {
      type: String,
      default: "",
    },

    // Real Google Calendar event id (empty in simulated mode) — needed to
    // patch/delete the same event later instead of creating a new one.
    calendarEventId: {
      type: String,
      default: "",
    },

    // The short code segment of meetingLink (e.g. "xxx-yyyy-zzz").
    meetingCode: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("ClassSession", classSessionSchema);
