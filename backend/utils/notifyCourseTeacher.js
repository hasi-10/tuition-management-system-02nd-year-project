const Notification = require("../models/Notification");
const Teacher = require("../models/Teacher/teacher");
const transporter = require("../config/email");
const { resolveTeacherNotificationTargets } = require("./notificationPreferences");

// Tells the teacher who owns a course about a change to one of their OWN
// classes, honouring that teacher's own notification preferences.
//
// This exists because the four class-event notifiers (cancel, reschedule,
// extra class, reminder) already build a notification and an email for every
// enrolled student and then stop — the teacher whose class it is was never a
// recipient. Rather than copy that block a fourth and fifth time, all four
// sites call this.
//
// Deliberately reuses the EXISTING notification types (ClassCancelled,
// ClassRescheduled, General, ClassReminder) and the existing Notification
// model — no new type is introduced, and nothing about the student half of
// those notifiers changes.
//
// A teacher notification is addressed with recipientId + recipientRole
// (students use studentId), which is exactly what the notification bell
// already reads via GET /api/notifications/recipient/:recipientId.
//
// Never throws: a class must still be cancelled/rescheduled even if the
// teacher lookup or their email fails.
async function notifyCourseTeacher({
  teacherId,
  preferenceKey,
  type,
  title,
  message,
  courseId,
  sessionId,
}) {
  try {
    if (!teacherId) return;

    const teacher = await Teacher.findById(teacherId, { userId: 1, email: 1 }).lean();
    // No linked User means nothing to address the notification to.
    if (!teacher?.userId) return;

    // One lookup decides both the in-app and the email question. Missing
    // preferences read as enabled, so existing teachers are opted in.
    const targets = await resolveTeacherNotificationTargets([teacher.userId], preferenceKey);

    if (targets.wantsNotification(teacher.userId)) {
      await Notification.create({
        recipientId: teacher.userId,
        recipientRole: "teacher",
        type,
        title,
        message,
        courseId,
        sessionId,
      });
    }

    // emailNotifications only ever suppresses this email — the in-app
    // notification above is decided solely by the event's own preference.
    if (teacher.email && targets.wantsEmail(teacher.userId)) {
      try {
        await transporter.sendMail({
          from: process.env.EMAIL_USER,
          to: teacher.email,
          subject: title,
          text: message,
        });
      } catch (emailErr) {
        console.log(`Teacher ${type} email failed:`, emailErr.message);
      }
    }
  } catch (err) {
    // Notifying the teacher must never break the class operation itself.
    console.log(`notifyCourseTeacher(${type}) failed:`, err.message);
  }
}

module.exports = { notifyCourseTeacher };
