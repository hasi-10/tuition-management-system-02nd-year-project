const cron = require("node-cron");
const Course = require("../models/Course/course");
const ClassSession = require("../models/ClassSession");
const Enrollment = require("../models/Enrollment/enrollment");
const Notification = require("../models/Notification");
const Teacher = require("../models/Teacher/teacher");
const transporter = require("../config/email");
const { combineDateAndTime, toDateStr, parseLocalDate } = require("./timeHelpers");

const {
  createCalendarEvent,
  updateCalendarEvent,
} = require("../services/googleCalendarService");

// How far ahead of a class's start time students get reminded.
const REMINDER_WINDOW_MINUTES = 30;

const DAY_INDEX = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

// Course only stores a recurring weekday (e.g. "Monday"), not a calendar
// date, so this resolves that weekday's next occurrence from `from`.
function nextDateForDay(dayName, from = new Date()) {
  const targetIdx = DAY_INDEX[dayName];
  if (targetIdx === undefined) return null;

  const diff = (targetIdx - from.getDay() + 7) % 7;
  const next = new Date(from);
  next.setHours(0, 0, 0, 0);
  next.setDate(from.getDate() + diff);
  return next;
}

// User-facing message for every "we could not get a real Meet link" case.
// Deliberately actionable: the fix is always for the teacher to connect (or
// re-authorise) their Google account with Calendar permission.
const MEET_UNAVAILABLE_MESSAGE =
  "Unable to create Google Meet class. Please connect/re-authorize your Google account.";

function meetError(detail) {
  const err = new Error(MEET_UNAVAILABLE_MESSAGE);
  err.statusCode = 400;
  err.detail = detail; // for the server log only — never sent to the client
  return err;
}

// Creates (or moves) the REAL Google Calendar event and returns the REAL
// Google Meet URL it produced. There is deliberately no simulated-link
// fallback: a random meet.google.com/xxx-xxxx-xxx URL is not a working
// conference, and saving one produces a class that looks fine in the
// database but cannot actually be joined from another account. Every
// failure path throws instead, so the caller decides how to surface it.
async function resolveMeetingDetails({ teacherId, summary, dateStr, startTime, endTime, existingEventId }) {
  const teacher = await Teacher.findById(teacherId);

  if (!teacher || !teacher.googleCalendar || !teacher.googleCalendar.connected) {
    throw meetError("teacher has not connected their Google account");
  }

  const refreshToken = teacher.googleCalendar.refreshToken;
  if (!refreshToken) {
    throw meetError("teacher has no stored Google refresh token");
  }

  const startDateTime = `${dateStr}T${startTime}:00`;
  const endDateTime = `${dateStr}T${endTime}:00`;
  const timeZone = "Asia/Colombo";

  let result;
  try {
    result = existingEventId
      ? await updateCalendarEvent({ refreshToken, eventId: existingEventId, summary, startDateTime, endDateTime, timeZone })
      : await createCalendarEvent({ refreshToken, summary, startDateTime, endDateTime, timeZone });
  } catch (err) {
    // "Request had insufficient authentication scopes" lands here when the
    // stored token predates the Calendar scope — the teacher must
    // re-authorise, which is what the message tells them to do.
    throw meetError(`Calendar API call failed: ${err.message}`);
  }

  // A successful event that came back WITHOUT a Meet URL is still a failure
  // for our purposes — Google did not create a conference.
  if (!result.meetingLink) {
    throw meetError("Calendar event created but Google returned no Meet conference URL");
  }

  return {
    meetingLink: result.meetingLink,
    calendarEventId: result.eventId || "",
    meetingCode: result.meetingLink.split("/").pop(),
  };
}

// Ensures every active Course has its next ClassSession created — lazy
// (one at a time), not pre-generating months ahead. Also flips
// already-past Scheduled sessions to Completed; this only runs once a day
// so "past" just means "before today", which is always safe regardless of
// what time the class itself was.
async function ensureUpcomingSessions() {
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  await ClassSession.updateMany(
    { status: "Scheduled", date: { $lt: startOfToday } },
    { $set: { status: "Completed" } }
  );

  const courses = await Course.find({ isActive: true });

  for (const course of courses) {
    const sessionDate = nextDateForDay(course.day, now);
    if (!sessionDate) continue;

    const existing = await ClassSession.findOne({
      courseId: course._id,
      date: sessionDate,
    });

    if (!existing) {
      // One teacher without a working Google connection must not stop the
      // nightly run for everyone else — so this course is skipped and logged,
      // and retried on the next run. No session is created rather than one
      // with an unusable link: a missing session is obvious and fixable,
      // a fake Meet URL silently fails at class time.
      let details;
      try {
        details = await resolveMeetingDetails({
          teacherId: course.teacherId,
          summary: `${course.subject} - ${course.grade}`,
          dateStr: toDateStr(sessionDate),
          startTime: course.startTime,
          endTime: course.endTime,
        });
      } catch (err) {
        console.log(
          `[sessionScheduler] Skipped "${course.subject} - ${course.grade}": ${err.detail || err.message}. ` +
            "The teacher needs to connect/re-authorize their Google account with Calendar permission."
        );
        continue;
      }

      await ClassSession.create({
        courseId: course._id,
        date: sessionDate,
        status: "Scheduled",
        meetingLink: details.meetingLink,
        calendarEventId: details.calendarEventId,
        meetingCode: details.meetingCode,
        startTime: course.startTime,
        endTime: course.endTime,
      });
    }
  }
}

// Called after a Course's day/startTime/endTime actually changes. Moves the
// course's current Scheduled session to the new date/time — patching the
// same real Calendar event when one exists, rather than creating a new
// one — and notifies every actively-enrolled student. No-op if no session
// has been generated yet (nothing to move or announce).
async function handleCourseReschedule(course) {
  // Narrowed to the regular (non-ad-hoc) session — a course can now have
  // multiple concurrent Scheduled sessions (the regular one + any ad-hoc
  // extras), and a course-level reschedule must only ever move the regular
  // one, never an extra class the teacher deliberately scheduled separately.
  const session = await ClassSession.findOne({
    courseId: course._id,
    status: "Scheduled",
    isAdHoc: false,
  });
  if (!session) return;

  const newDate = nextDateForDay(course.day);
  if (!newDate) return;

  const { meetingLink, calendarEventId, meetingCode } = await resolveMeetingDetails({
    teacherId: course.teacherId,
    existingEventId: session.calendarEventId,
    summary: `${course.subject} - ${course.grade}`,
    dateStr: toDateStr(newDate),
    startTime: course.startTime,
    endTime: course.endTime,
  });

  session.date = newDate;
  session.meetingLink = meetingLink;
  session.calendarEventId = calendarEventId;
  session.meetingCode = meetingCode;
  session.startTime = course.startTime;
  session.endTime = course.endTime;
  await session.save();

  const enrollments = await Enrollment.find({
    courseId: course._id,
    status: "Active",
  }).populate("studentId");

  const newDateLabel = newDate.toLocaleDateString();
  const title = `${course.subject} class rescheduled`;
  const message = `Your ${course.subject} class has been rescheduled to ${course.day} ${newDateLabel}, ${course.startTime} - ${course.endTime}.`;

  await Promise.all(
    enrollments
      .filter((e) => e.studentId)
      .map(async (enrollment) => {
        await Notification.create({
          studentId: enrollment.studentId._id,
          type: "ClassRescheduled",
          title,
          message,
          courseId: course._id,
          sessionId: session._id,
        });

        if (enrollment.studentId.email) {
          try {
            await transporter.sendMail({
              from: process.env.EMAIL_USER,
              to: enrollment.studentId.email,
              subject: title,
              text: message,
            });
          } catch (emailErr) {
            console.log("Reschedule email failed:", emailErr.message);
          }
        }
      })
  );
}

// Creates a one-off extra/make-up ClassSession for a teacher's real
// (Course) grade/classType assignment — this is what "Schedule new class"
// actually calls now, instead of writing to the disconnected Class model.
// Throws (with a statusCode) if the teacher has no active Course matching
// the given grade/classType, since there'd be no enrolled students to
// reach at all.
async function scheduleAdHocSession({ teacherId, grade, classType, date, startTime, endTime }) {
  const course = await Course.findOne({
    teacherId,
    grade,
    classType: classType || null,
    isActive: true,
  });

  if (!course) {
    const err = new Error(
      "No active course found for this grade/class type. Ask an admin to assign this schedule to you first."
    );
    err.statusCode = 404;
    throw err;
  }

  const sessionDate = parseLocalDate(date);

  const { meetingLink, calendarEventId, meetingCode } = await resolveMeetingDetails({
    teacherId: course.teacherId,
    summary: `${course.subject} - ${course.grade}`,
    dateStr: date,
    startTime,
    endTime,
  });

  const session = await ClassSession.create({
    courseId: course._id,
    date: sessionDate,
    status: "Scheduled",
    meetingLink,
    calendarEventId,
    meetingCode,
    startTime,
    endTime,
    isAdHoc: true,
  });

  const enrollments = await Enrollment.find({
    courseId: course._id,
    status: "Active",
  }).populate("studentId");

  const dateLabel = sessionDate.toLocaleDateString();
  const title = `New ${course.subject} class scheduled`;
  const message = `An extra ${course.subject} class has been scheduled on ${dateLabel}, ${startTime} - ${endTime}.`;

  await Promise.all(
    enrollments
      .filter((e) => e.studentId)
      .map(async (enrollment) => {
        await Notification.create({
          studentId: enrollment.studentId._id,
          type: "General",
          title,
          message,
          courseId: course._id,
          sessionId: session._id,
        });

        if (enrollment.studentId.email) {
          try {
            await transporter.sendMail({
              from: process.env.EMAIL_USER,
              to: enrollment.studentId.email,
              subject: title,
              text: message,
            });
          } catch (emailErr) {
            console.log("Ad-hoc class email failed:", emailErr.message);
          }
        }
      })
  );

  return session;
}

// Finds sessions starting within REMINDER_WINDOW_MINUTES that haven't been
// reminded yet, notifies every actively-enrolled student (in-app +
// email), and flags the session so it's never reminded twice.
async function sendUpcomingReminders() {
  const now = new Date();

  const sessions = await ClassSession.find({
    status: "Scheduled",
    reminderSent: false,
  }).populate("courseId");

  for (const session of sessions) {
    if (!session.courseId) continue;

    const course = session.courseId;
    const sessionStartTime = session.startTime || course.startTime;
    const start = combineDateAndTime(session.date, sessionStartTime);
    const minutesUntilStart = (start - now) / (60 * 1000);

    // only remind once we're inside the window and the class hasn't started
    if (minutesUntilStart > REMINDER_WINDOW_MINUTES || minutesUntilStart < 0) continue;

    const enrollments = await Enrollment.find({
      courseId: course._id,
      status: "Active",
    }).populate("studentId");

    const sessionDateLabel = new Date(session.date).toLocaleDateString();
    const title = `Upcoming ${course.subject} class`;
    const message = `Your ${course.subject} class starts soon (${sessionDateLabel} at ${sessionStartTime}).`;

    await Promise.all(
      enrollments
        .filter((e) => e.studentId)
        .map(async (enrollment) => {
          await Notification.create({
            studentId: enrollment.studentId._id,
            type: "ClassReminder",
            title,
            message,
            courseId: course._id,
            sessionId: session._id,
          });

          if (enrollment.studentId.email) {
            try {
              await transporter.sendMail({
                from: process.env.EMAIL_USER,
                to: enrollment.studentId.email,
                subject: title,
                text: message,
              });
            } catch (emailErr) {
              // Don't block other students' reminders if one email bounces
              console.log("Reminder email failed:", emailErr.message);
            }
          }
        })
    );

    session.reminderSent = true;
    await session.save();
  }
}

// Runs once at server boot (so sessions exist immediately, not just after
// the first 2am tick) and then nightly at 2am for session generation;
// reminders are checked every 5 minutes.
function startSessionScheduler() {
  ensureUpcomingSessions().catch((err) =>
    console.log("Session generation error:", err.message)
  );

  cron.schedule("0 2 * * *", () => {
    ensureUpcomingSessions().catch((err) =>
      console.log("Session generation error:", err.message)
    );
  });

  cron.schedule("*/5 * * * *", () => {
    sendUpcomingReminders().catch((err) =>
      console.log("Reminder job error:", err.message)
    );
  });
}

module.exports = {
  startSessionScheduler,
  ensureUpcomingSessions,
  sendUpcomingReminders,
  handleCourseReschedule,
  scheduleAdHocSession,
  nextDateForDay,
  resolveMeetingDetails,
  MEET_UNAVAILABLE_MESSAGE,
};
