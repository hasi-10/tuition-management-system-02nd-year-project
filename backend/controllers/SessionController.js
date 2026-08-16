const ClassSession = require("../models/ClassSession");
const Enrollment = require("../models/Enrollment/enrollment");
const Attendance = require("../models/Attendance");
const RecordingView = require("../models/RecordingView");
const Notification = require("../models/Notification");
const Teacher = require("../models/Teacher/teacher");
const transporter = require("../config/email");
const { combineDateAndTime } = require("../utils/timeHelpers");
const { deleteCalendarEvent } = require("../services/googleCalendarService");
const { scheduleAdHocSession } = require("../utils/sessionScheduler");
const { resolveNotificationTargets } = require("../utils/notificationPreferences");
const { notifyCourseTeacher } = require("../utils/notifyCourseTeacher");
const {
  LATE_AFTER_MINUTES,
  LEFT_EARLY_THRESHOLD,
  recordRejoin,
  recordLeave,
} = require("../utils/attendanceHistory");

// Students may join up to this many minutes before the scheduled start.
const JOIN_EARLY_MINUTES = 10;

// Best-effort real-Calendar cleanup — app-specific policy (look up the
// teacher's stored refresh token, silently no-op if not connected) layered
// on top of the generic, reusable googleCalendarService. A Calendar-side
// failure must never block cancellation/deletion, which have already
// succeeded in our own database by the time this runs.
async function bestEffortDeleteCalendarEvent({ teacherId, calendarEventId }) {
  if (!calendarEventId) return;

  try {
    const teacher = await Teacher.findById(teacherId);
    if (!teacher || !teacher.googleCalendar || !teacher.googleCalendar.connected) return;

    await deleteCalendarEvent({
      refreshToken: teacher.googleCalendar.refreshToken,
      eventId: calendarEventId,
    });
  } catch (err) {
    console.log("Calendar event delete failed (non-fatal):", err.message);
  }
}

// =================================
// JOIN A SESSION
// Gates access (enrollment + teacher open/close + live time window) and
// marks attendance automatically — the frontend never reads meetingLink
// directly, it always goes through this endpoint first.
// =================================
const joinSession = async (req, res) => {
  try {
    // A student always joins as themselves — taken from the verified JWT, not
    // the request body, so attendance cannot be marked for someone else and
    // the payment gate cannot be sidestepped by naming a paid classmate.
    const studentId = req.user?.role === "student" ? req.user.id : req.body.studentId;

    if (!studentId) {
      return res.status(400).json({
        success: false,
        message: "studentId is required",
      });
    }

    const session = await ClassSession.findById(req.params.id).populate("courseId");

    if (!session || !session.courseId) {
      return res.status(404).json({
        success: false,
        message: "Class session not found",
      });
    }

    const course = session.courseId;

    if (session.status === "Cancelled") {
      return res.status(403).json({
        success: false,
        message: "This class has been cancelled.",
      });
    }

    // Membership only — whether the paid period is still current is decided
    // by the route's requireActiveCourseAccess gate, computed from the clock.
    const enrollment = await Enrollment.findOne({
      studentId,
      courseId: course._id,
    });

    if (!enrollment) {
      return res.status(403).json({
        success: false,
        message: "You are not enrolled in this course.",
      });
    }

    if (!course.meetingOpen) {
      return res.status(403).json({
        success: false,
        message: "The teacher has closed access to this class.",
      });
    }

    const now = new Date();
    const start = combineDateAndTime(session.date, session.startTime || course.startTime);
    const end = combineDateAndTime(session.date, session.endTime || course.endTime);
    const earlyWindowStart = new Date(start.getTime() - JOIN_EARLY_MINUTES * 60 * 1000);

    if (now < earlyWindowStart) {
      return res.status(403).json({
        success: false,
        message: "This class hasn't started yet.",
      });
    }

    if (now > end) {
      return res.status(403).json({
        success: false,
        message: "This class has already ended.",
      });
    }

    // Present if joined within the first LATE_AFTER_MINUTES of the scheduled
    // start, Late otherwise — join is still allowed all the way through end
    // (checked above), this only affects the status recorded.
    const lateAfter = new Date(start.getTime() + LATE_AFTER_MINUTES * 60 * 1000);
    const joinStatus = now <= lateAfter ? "Present" : "Late";

    // First join creates the row (with session 1 already in
    // attendanceHistory); a later rejoin (student left and is joining
    // again) appends a new history entry instead of the old silent no-op —
    // clicking Join again while already in an open session still no-ops,
    // exactly as before.
    const existingAttendance = await Attendance.findOne({ sessionId: session._id, studentId });
    console.log("[Attendance] joinSession reached:", { sessionId: String(session._id), studentId, existingRow: !!existingAttendance });

    if (!existingAttendance) {
      await Attendance.create({
        sessionId: session._id,
        studentId,
        courseId: course._id,
        joinedAt: now,
        status: joinStatus,
        attendanceHistory: [{ joinTime: now, leaveTime: null, durationMinutes: null }],
        reconnectCount: 0,
      });
      console.log("[Attendance] first join — created row with history[0]");
    } else {
      const lastBefore = existingAttendance.attendanceHistory?.[existingAttendance.attendanceHistory.length - 1];
      console.log("[Attendance] existing row found — last entry leaveTime:", lastBefore?.leaveTime ?? existingAttendance.leftAt, "(null/undefined means still open -> rejoin will no-op)");
      recordRejoin(existingAttendance, now);
      console.log("[Attendance] recordRejoin() ran — history length now:", existingAttendance.attendanceHistory.length, "reconnectCount:", existingAttendance.reconnectCount);
      await existingAttendance.save();
      console.log("[Attendance] existingAttendance.save() completed");
    }

    res.json({
      success: true,
      meetingLink: session.meetingLink || course.meetingLink,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =================================
// CANCEL A SESSION (teacher)
// Notifies every actively-enrolled student, both in-app and by email.
// =================================
const cancelSession = async (req, res) => {
  try {
    const { reason } = req.body;

    const session = await ClassSession.findById(req.params.id).populate("courseId");

    if (!session || !session.courseId) {
      return res.status(404).json({
        success: false,
        message: "Class session not found",
      });
    }

    if (session.status === "Cancelled") {
      return res.status(400).json({
        success: false,
        message: "This session is already cancelled.",
      });
    }

    // Captured before clearing — bestEffortDeleteCalendarEvent below still
    // needs the real event id to delete it on Google's side.
    const calendarEventIdToDelete = session.calendarEventId;

    session.status = "Cancelled";
    session.cancelReason = reason || "";
    // The meeting link is no longer valid once cancelled — clear it rather
    // than leaving a stale link/event id on a class nobody can join.
    session.meetingLink = "";
    session.calendarEventId = "";
    session.meetingCode = "";
    await session.save();

    await bestEffortDeleteCalendarEvent({
      teacherId: session.courseId.teacherId,
      calendarEventId: calendarEventIdToDelete,
    });

    const course = session.courseId;

    const enrollments = await Enrollment.find({
      courseId: course._id,
      status: "Active",
    }).populate("studentId");

    const sessionDateLabel = new Date(session.date).toLocaleDateString();
    const title = `${course.subject} class cancelled`;
    const message = reason
      ? `Your ${course.subject} class on ${sessionDateLabel} has been cancelled: ${reason}`
      : `Your ${course.subject} class on ${sessionDateLabel} has been cancelled.`;

    // A cancellation is a system announcement. One query decides for every
    // recipient at once; students who opted out are skipped individually.
    const targets = await resolveNotificationTargets(
      enrollments.map((e) => e.studentId?._id),
      "systemAnnouncements"
    );

    await Promise.all(
      enrollments
        .filter((e) => e.studentId)
        .map(async (enrollment) => {
          if (!targets.wantsNotification(enrollment.studentId._id)) return;

          await Notification.create({
            studentId: enrollment.studentId._id,
            type: "ClassCancelled",
            title,
            message,
            courseId: course._id,
            sessionId: session._id,
          });

          if (enrollment.studentId.email && targets.wantsEmail(enrollment.studentId._id)) {
            try {
              await transporter.sendMail({
                from: process.env.EMAIL_USER,
                to: enrollment.studentId.email,
                subject: title,
                text: message,
              });
            } catch (emailErr) {
              // Don't fail the whole cancellation if one email bounces
              console.log("Cancellation email failed:", emailErr.message);
            }
          }
        })
    );

    // The teacher whose class this is gets told too, gated by their own
    // "Class changes" preference. Runs after the student loop and creates
    // exactly one notification, so nothing above is duplicated.
    await notifyCourseTeacher({
      teacherId: course.teacherId,
      preferenceKey: "classChanges",
      type: "ClassCancelled",
      title,
      message,
      courseId: course._id,
      sessionId: session._id,
    });

    res.json({
      success: true,
      message: "Session cancelled and students notified.",
      data: session,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =================================
// END A SESSION (teacher, manual — doesn't wait for the nightly cron)
// =================================
const endSession = async (req, res) => {
  try {
    const session = await ClassSession.findById(req.params.id);

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Class session not found",
      });
    }

    if (session.status !== "Scheduled") {
      return res.status(400).json({
        success: false,
        message: "Only a scheduled session can be ended.",
      });
    }

    session.status = "Completed";
    await session.save();

    res.json({
      success: true,
      message: "Session ended.",
      data: session,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =================================
// LEAVE A SESSION (student — records leftAt on their Attendance row)
// =================================
const leaveSession = async (req, res) => {
  try {
    const { studentId } = req.body;

    if (!studentId) {
      return res.status(400).json({
        success: false,
        message: "studentId is required",
      });
    }

    const attendance = await Attendance.findOne({ sessionId: req.params.id, studentId });

    if (!attendance) {
      return res.status(404).json({
        success: false,
        message: "No attendance record found — you haven't joined this class.",
      });
    }

    const now = new Date();

    // Duration + Left Early check need the session's scheduled start/end —
    // load it the same way joinSession does.
    const session = await ClassSession.findById(req.params.id).populate("courseId");

    let scheduledMinutes = 0;
    let lateAfter = null;

    if (session && session.courseId) {
      const course = session.courseId;
      const start = combineDateAndTime(session.date, session.startTime || course.startTime);
      const end = combineDateAndTime(session.date, session.endTime || course.endTime);
      scheduledMinutes = (end.getTime() - start.getTime()) / 60000;
      lateAfter = new Date(start.getTime() + LATE_AFTER_MINUTES * 60 * 1000);
    }

    console.log("[Attendance] leaveSession reached:", { sessionId: req.params.id, studentId, historyLengthBefore: attendance.attendanceHistory?.length ?? 0 });

    // Closes the current (possibly rejoined) session, and recomputes Final
    // Leave / Total Duration / Reconnects / status from the full history —
    // not just this one segment — so a student who left early and rejoined
    // to make up the time isn't stuck at "Left Early".
    recordLeave(attendance, now, { scheduledMinutes, firstJoinLateCutoff: lateAfter });
    console.log("[Attendance] recordLeave() ran — historyLength:", attendance.attendanceHistory.length, "reconnectCount:", attendance.reconnectCount, "totalDuration:", attendance.durationMinutes, "status:", attendance.status);

    await attendance.save();
    console.log("[Attendance] attendance.save() completed (leave)");

    res.json({
      success: true,
      message: "Left class recorded.",
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =================================
// SCHEDULE AN AD-HOC EXTRA/MAKE-UP CLASS (teacher, "Schedule new class")
// Creates a real ClassSession tied to the teacher's existing Course for
// this grade/classType — reaches real enrolled students, unlike the
// retired Class model this used to write to.
// =================================
const scheduleSession = async (req, res) => {
  try {
    const { teacherId, grade, classType, date, startTime, endTime } = req.body;

    if (!teacherId || !grade || !date || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        message: "teacherId, grade, date, startTime and endTime are required",
      });
    }

    const session = await scheduleAdHocSession({
      teacherId,
      grade,
      classType,
      date,
      startTime,
      endTime,
    });

    res.status(201).json({
      success: true,
      message: "Class scheduled and students notified.",
      data: session,
    });
  } catch (err) {
    console.log(err);
    res.status(err.statusCode || 500).json({
      success: false,
      message: err.message,
    });
  }
};

// =================================
// DELETE A SESSION (teacher — permanently removes a finished/cancelled
// class record). Best-effort real-Calendar cleanup, never blocking.
// =================================
const deleteSession = async (req, res) => {
  try {
    const session = await ClassSession.findById(req.params.id).populate("courseId");

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Class session not found",
      });
    }

    if (session.courseId) {
      await bestEffortDeleteCalendarEvent({
        teacherId: session.courseId.teacherId,
        calendarEventId: session.calendarEventId,
      });
    }

    await Attendance.deleteMany({ sessionId: session._id });
    await RecordingView.deleteMany({ sessionId: session._id });
    await ClassSession.findByIdAndDelete(session._id);

    res.json({
      success: true,
      message: "Session deleted.",
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =================================
// LIST SESSIONS FOR A COURSE (teacher view)
// =================================
const getSessionsForCourse = async (req, res) => {
  try {
    const sessions = await ClassSession.find({ courseId: req.params.courseId }).sort({
      date: -1,
    });

    res.json({
      success: true,
      data: sessions,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

module.exports = {
  joinSession,
  cancelSession,
  endSession,
  leaveSession,
  scheduleSession,
  deleteSession,
  getSessionsForCourse,
  combineDateAndTime,
  // re-exported (now sourced from utils/attendanceHistory.js) so
  // controllers/attendanceController.js's existing import keeps working
  // unchanged — that endpoint pair itself is intentionally untouched here.
  LATE_AFTER_MINUTES,
  LEFT_EARLY_THRESHOLD,
};
