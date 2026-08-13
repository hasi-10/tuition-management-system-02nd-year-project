// Small, additive, read-only endpoint powering the "Scheduled Class"
// dropdown on Teacher Attendance Analytics and Admin Attendance
// Management. It only *reads* Course/ClassSession/Attendance — never
// creates, edits, or deletes anything — so none of the real attendance
// join/leave/history logic in SessionController.js is touched by this
// file existing.

const Course = require("../models/Course/course");
const ClassSession = require("../models/ClassSession");
const Attendance = require("../models/Attendance");

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// =================================
// GET /api/sessions/filter
// Query: teacherId (optional — omitted means "across all teachers", used
//        by Admin when no Teacher filter is set), subject, grade,
//        classType, date (YYYY-MM-DD)
//
// Returns every scheduled class matching the given filters that actually
// has attendance data to analyze — a session counts once it's Completed,
// or once it's Scheduled but a student has already joined it (the same
// rule the attendance analytics endpoints use). That keeps this list in
// lock-step with what those endpoints will actually return once one of
// these sessions is selected: no dropdown item that quietly leads to an
// empty result.
// =================================
const getFilteredSessions = async (req, res) => {
  try {
    const { teacherId, subject, grade, classType, date } = req.query;

    const courseFilter = { isActive: true };
    if (teacherId) courseFilter.teacherId = teacherId;

    let courses = await Course.find(courseFilter);

    if (subject) {
      const re = new RegExp(`^${escapeRegex(subject.trim())}$`, "i");
      courses = courses.filter((c) => re.test(c.subject));
    }
    if (grade) courses = courses.filter((c) => c.grade === grade);
    if (classType) courses = courses.filter((c) => c.classType === classType);

    const courseIds = courses.map((c) => c._id);
    const courseById = Object.fromEntries(courses.map((c) => [c._id.toString(), c]));

    if (courseIds.length === 0) {
      return res.json({ success: true, data: [] });
    }

    const sessionQuery = { courseId: { $in: courseIds }, status: { $in: ["Completed", "Scheduled"] } };

    if (date) {
      const start = new Date(date);
      start.setHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      sessionQuery.date = { $gte: start, $lt: end };
    }

    const candidateSessions = await ClassSession.find(sessionQuery).sort({ date: -1 });

    if (candidateSessions.length === 0) {
      return res.json({ success: true, data: [] });
    }

    const candidateSessionIds = candidateSessions.map((s) => s._id);
    const attendanceRows = await Attendance.find({ sessionId: { $in: candidateSessionIds } }).select("sessionId");
    const sessionIdsWithAttendance = new Set(attendanceRows.map((r) => r.sessionId.toString()));

    const data = candidateSessions
      .filter((s) => s.status === "Completed" || sessionIdsWithAttendance.has(s._id.toString()))
      .map((s) => {
        const course = courseById[s.courseId.toString()];
        return {
          sessionId: s._id,
          teacherId: course.teacherId,
          teacherName: course.teacherName,
          subject: course.subject,
          grade: course.grade,
          classType: course.classType || null,
          date: s.date,
          meetingStartTime: s.startTime || course.startTime || "",
          meetingEndTime: s.endTime || course.endTime || "",
        };
      });

    res.json({ success: true, data });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

// =================================
// GET /api/course-filter-options
// Query: teacherId (optional), subject (optional), grade (optional)
//
// Powers the cascading Teacher -> Subject -> Grade -> Class Type step of
// the "Scheduled Class" filter flow on Admin Attendance Management (and
// anywhere else that wants it): each list is scoped by whichever levels
// above it are already selected, so picking a Teacher narrows Subjects,
// picking a Subject narrows Grades, and picking a Grade narrows Class
// Types — read-only, only reads Course.
// =================================
const getCourseFilterOptions = async (req, res) => {
  try {
    const { teacherId, subject, grade } = req.query;

    const courseFilter = { isActive: true };
    if (teacherId) courseFilter.teacherId = teacherId;

    const coursesForTeacher = await Course.find(courseFilter);
    const subjects = [...new Set(coursesForTeacher.map((c) => c.subject.trim()))].sort();

    let coursesForSubject = coursesForTeacher;
    if (subject) {
      const re = new RegExp(`^${escapeRegex(subject.trim())}$`, "i");
      coursesForSubject = coursesForSubject.filter((c) => re.test(c.subject));
    }
    const grades = [...new Set(coursesForSubject.map((c) => c.grade))].sort();

    let coursesForGrade = coursesForSubject;
    if (grade) coursesForGrade = coursesForGrade.filter((c) => c.grade === grade);
    const classTypes = [...new Set(coursesForGrade.filter((c) => c.classType).map((c) => c.classType))].sort();

    res.json({ success: true, data: { subjects, grades, classTypes } });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

module.exports = { getFilteredSessions, getCourseFilterOptions };
