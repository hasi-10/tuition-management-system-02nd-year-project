const ClassSession = require("../models/ClassSession");
const Attendance = require("../models/Attendance");
const { combineDateAndTime, LATE_AFTER_MINUTES, LEFT_EARLY_THRESHOLD } = require("./SessionController");
const { recordRejoin, recordLeave } = require("../utils/attendanceHistory");

// Dedicated /api/attendance/* endpoints. These reuse the same Attendance
// model and the same Present/Late/Left-Early rules already used by the real
// "Join Online Class" flow (POST /api/sessions/:id/join, PUT /api/sessions/:id/leave
// in SessionController.js) — this is NOT a second attendance system, just an
// additional, simpler entry point onto the same collection. The existing
// session-join endpoint remains the one actually wired to the live button
// and keeps its own extra gating (enrollment, meetingOpen, join-window);
// this one only does what's asked here: schedule exists, no duplicate,
// time-based status, save.

// =================================
// JOIN — POST /api/attendance/join
// Body: { scheduleId, studentId }
// =================================
const joinAttendance = async (req, res) => {
  try {
    const { scheduleId, studentId } = req.body;

    if (!scheduleId || !studentId) {
      return res.status(400).json({
        success: false,
        message: "scheduleId and studentId are required",
      });
    }

    // 1. Verify schedule exists
    const session = await ClassSession.findById(scheduleId).populate("courseId");

    if (!session || !session.courseId) {
      return res.status(404).json({
        success: false,
        message: "Scheduled class not found",
      });
    }

    // 2. Prevent duplicate attendance — "duplicate" specifically means
    // still being in an open (un-left) session for this class. A rejoin
    // after already leaving is a legitimate new session, not a duplicate,
    // and is recorded via recordRejoin below instead of rejected.
    const existing = await Attendance.findOne({ sessionId: scheduleId, studentId });

    if (existing) {
      const openBeforeRejoin = existing.attendanceHistory?.length
        ? !existing.attendanceHistory[existing.attendanceHistory.length - 1].leaveTime
        : !existing.leftAt;

      if (openBeforeRejoin) {
        return res.status(409).json({
          success: false,
          message: "Attendance already marked for this class",
        });
      }
    }

    // 3-4. Scheduled start time vs now -> Present or Late
    const course = session.courseId;
    const now = new Date();
    const start = combineDateAndTime(session.date, session.startTime || course.startTime);
    const lateAfter = new Date(start.getTime() + LATE_AFTER_MINUTES * 60 * 1000);
    const status = now <= lateAfter ? "Present" : "Late";

    // 5. Save — first join creates the row, a rejoin appends a new
    // attendanceHistory entry (reconnectCount is bumped inside recordRejoin).
    if (!existing) {
      await Attendance.create({
        sessionId: scheduleId,
        studentId,
        courseId: course._id,
        joinedAt: now,
        status,
        attendanceHistory: [{ joinTime: now, leaveTime: null, durationMinutes: null }],
        reconnectCount: 0,
      });
    } else {
      recordRejoin(existing, now);
      await existing.save();
    }

    res.status(201).json({
      success: true,
      message: "Attendance marked successfully",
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
// LEAVE — PATCH /api/attendance/leave
// Body: { attendanceId }
// =================================
const leaveAttendance = async (req, res) => {
  try {
    const { attendanceId } = req.body;

    if (!attendanceId) {
      return res.status(400).json({
        success: false,
        message: "attendanceId is required",
      });
    }

    const attendance = await Attendance.findById(attendanceId);

    if (!attendance) {
      return res.status(404).json({
        success: false,
        message: "Attendance record not found",
      });
    }

    const now = new Date();
    const session = await ClassSession.findById(attendance.sessionId).populate("courseId");

    let scheduledMinutes = 0;
    let lateAfter = null;

    if (session && session.courseId) {
      const course = session.courseId;
      const start = combineDateAndTime(session.date, session.startTime || course.startTime);
      const end = combineDateAndTime(session.date, session.endTime || course.endTime);
      scheduledMinutes = (end.getTime() - start.getTime()) / 60000;
      lateAfter = new Date(start.getTime() + LATE_AFTER_MINUTES * 60 * 1000);
    }

    // Closes the current (possibly rejoined) session and recomputes Final
    // Leave / Total Duration / Reconnects / status from the full history —
    // same shared logic SessionController.js's leaveSession uses.
    recordLeave(attendance, now, { scheduledMinutes, firstJoinLateCutoff: lateAfter });

    await attendance.save();

    res.json({
      success: true,
      message: "Attendance updated successfully",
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
// GET STUDENT ATTENDANCE — GET /api/attendance/student/:studentId
// All records for one student, newest first.
// =================================
const getStudentAttendance = async (req, res) => {
  try {
    const { studentId } = req.params;

    const records = await Attendance.find({ studentId }).sort({ joinedAt: -1 });

    res.json({
      success: true,
      data: records,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

module.exports = { joinAttendance, leaveAttendance, getStudentAttendance };
