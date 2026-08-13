const Course = require("../models/Course/course");
const { generateMeetLink } = require("./meetLink");
const { handleCourseReschedule } = require("./sessionScheduler");

// Keeps the Course collection (the thing the student Payment page actually
// reads from) in sync with a teacher's grade/batch assignments. A teacher
// being "assigned" a grade in Manage Teachers is not by itself bookable —
// there needs to be a real Course with a day/time/fee. This is called from
// both teacher creation and teacher edit so a course only ever needs to be
// created/updated in one place.
//
// gradeSchedules: [{ grade, classType, day, startTime, endTime, monthlyFee }]
// Existing courses for this teacher that are no longer in gradeSchedules are
// soft-deactivated (isActive: false) rather than deleted, so any student
// already enrolled keeps their course/enrollment history intact.
async function syncCoursesForTeacher(teacher, gradeSchedules) {
  const schedules = Array.isArray(gradeSchedules) ? gradeSchedules : [];

  const existingCourses = await Course.find({ teacherId: teacher._id });

  const matches = (course, entry) =>
    course.grade === entry.grade && (course.classType || null) === (entry.classType || null);

  for (const entry of schedules) {
    if (!entry.day || !entry.startTime || !entry.endTime || !entry.monthlyFee) continue;

    const existing = existingCourses.find((c) => matches(c, entry));

    if (existing) {
      // Only a real reschedule (day/start/end actually changing) regenerates
      // the Meet link — editing the fee alone shouldn't invalidate a link
      // students may already have.
      const isReschedule =
        entry.day !== existing.day ||
        entry.startTime !== existing.startTime ||
        entry.endTime !== existing.endTime;

      existing.day = entry.day;
      existing.startTime = entry.startTime;
      existing.endTime = entry.endTime;
      existing.monthlyFee = Number(entry.monthlyFee);
      existing.teacherName = teacher.name;
      existing.subject = teacher.subject;
      existing.isActive = true;
      if (isReschedule) {
        existing.meetingLink = generateMeetLink();
      }
      await existing.save();

      if (isReschedule) {
        // Best-effort — a Calendar/notification hiccup must never fail the
        // teacher save itself, which has already succeeded above.
        handleCourseReschedule(existing).catch((err) =>
          console.log("Course reschedule follow-up failed:", err.message)
        );
      }
    } else {
      await Course.create({
        teacherId: teacher._id,
        teacherName: teacher.name,
        subject: teacher.subject,
        grade: entry.grade,
        classType: entry.classType || null,
        day: entry.day,
        startTime: entry.startTime,
        endTime: entry.endTime,
        monthlyFee: Number(entry.monthlyFee),
        meetingLink: generateMeetLink(),
        isActive: true,
      });
    }
  }

  const removed = existingCourses.filter((c) => !schedules.some((entry) => matches(c, entry)));

  for (const course of removed) {
    course.isActive = false;
    await course.save();
  }
}

module.exports = { syncCoursesForTeacher };
