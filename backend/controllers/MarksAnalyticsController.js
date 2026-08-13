// Teacher/Admin "Results & Performance" dashboard — read-only analytics
// over the existing Assessment + StudentAssessment collections. This is
// deliberately separate from:
//   - AssessmentController.js (create/edit/delete assessments, save marks)
//     which this file never touches — no marks are written here.
//   - ResultsController.js (the STUDENT-facing "My Results" page), which
//     stays untouched and keeps serving individual students their own data.
// Everything below is aggregation only, computed fresh from the stored
// records on every request — nothing cached or duplicated.

const Assessment = require("../models/Assessment");
const StudentAssessment = require("../models/StudentAssessment");
const Enrollment = require("../models/Enrollment/enrollment");
const User = require("../models/User");
const StudentProfile = require("../models/StudentProfile");

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// No pass/fail mark convention exists anywhere else in this codebase
// (Quiz, Submission, Assessment models all lack one) — 40% is used here
// as a standard, clearly-documented default purely for the Pass/Fail
// summary cards. Not read from or written to any model.
const PASS_THRESHOLD_PCT = 40;

// =================================
// GET /api/marks-analytics
// Query params (all optional):
//   teacherId   — restricts the whole dashboard to one teacher's own
//                 assessments (Teacher role). Omitted entirely for Admin,
//                 who sees every teacher's assessments.
//   subject, grade, classType, year, month, assessmentId — narrows the
//                 already-scoped assessment set further.
// =================================
const getMarksAnalytics = async (req, res) => {
  try {
    const { teacherId, subject, grade, classType, year, month, assessmentId } = req.query;

    // ---- SCOPE: every assessment this role is allowed to see, before the
    // fine-grained filters are applied. Filter dropdown option lists are
    // built from this so they don't collapse away as filters narrow. ----
    const baseFilter = {};
    if (teacherId) baseFilter.teacherId = teacherId;
    const scopeAssessments = await Assessment.find(baseFilter).sort({ assessmentDate: -1 });

    const filterOptions = {
      subjects: [...new Set(scopeAssessments.map((a) => a.subject).filter(Boolean))].sort(),
      classes: [...new Map(
        scopeAssessments.map((a) => [`${a.grade}||${a.classType || ""}`, { grade: a.grade, classType: a.classType || null }])
      ).values()],
      years: [...new Set(scopeAssessments.map((a) => a.year).filter(Boolean))].sort((x, y) => y - x),
      months: MONTHS,
      assessments: scopeAssessments.map((a) => ({
        id: a._id, title: a.title, subject: a.subject, grade: a.grade,
        classType: a.classType || null, year: a.year, month: a.month,
        totalMarks: a.totalMarks, assessmentDate: a.assessmentDate,
      })),
    };

    // ---- Apply the selected filters on top of scope ----
    let filtered = scopeAssessments;
    if (subject) filtered = filtered.filter((a) => a.subject === subject);
    if (grade) filtered = filtered.filter((a) => a.grade === grade);
    if (classType) filtered = filtered.filter((a) => (a.classType || "") === classType);
    if (year) filtered = filtered.filter((a) => a.year === Number(year));
    if (month) filtered = filtered.filter((a) => a.month === month);
    if (assessmentId) filtered = filtered.filter((a) => a._id.toString() === assessmentId);

    const assessmentById = {};
    filtered.forEach((a) => (assessmentById[a._id.toString()] = a));
    const assessmentIds = filtered.map((a) => a._id);
    const courseIds = [...new Set(filtered.map((a) => a.courseId.toString()))];

    const [marks, enrollments] = await Promise.all([
      StudentAssessment.find({ assessmentId: { $in: assessmentIds } }),
      Enrollment.find({ courseId: { $in: courseIds }, status: "Active" }),
    ]);

    // Enrolled-student roster for this scope — the "Total Students" and
    // Student Performance table source, independent of who has marks yet.
    const studentIds = [...new Set(enrollments.map((e) => e.studentId.toString()))];
    const [users, profiles] = await Promise.all([
      User.find({ _id: { $in: studentIds } }).select("name email"),
      StudentProfile.find({ userId: { $in: studentIds } }),
    ]);
    const profileByUserId = {};
    profiles.forEach((p) => (profileByUserId[p.userId.toString()] = p));
    const nameOf = (userId) => profileByUserId[userId]?.fullName || users.find((u) => u._id.toString() === userId)?.name || "Unknown";

    // Every mark, enriched with its assessment's info + percentage.
    const enrichedMarks = marks
      .filter((m) => assessmentById[m.assessmentId.toString()])
      .map((m) => {
        const a = assessmentById[m.assessmentId.toString()];
        const studentId = m.studentId.toString();
        return {
          studentId,
          studentName: nameOf(studentId),
          assessmentId: a._id.toString(),
          assessmentTitle: a.title,
          assessmentType: a.assessmentType,
          subject: a.subject,
          obtained: m.obtainedMarks,
          total: a.totalMarks,
          percent: a.totalMarks > 0 ? Math.round((m.obtainedMarks / a.totalMarks) * 100) : 0,
          month: a.month,
          year: a.year,
          date: a.assessmentDate,
        };
      });

    // ---- SUMMARY ----
    const totalObtainedAll = enrichedMarks.reduce((s, m) => s + m.obtained, 0);
    const totalPossibleAll = enrichedMarks.reduce((s, m) => s + m.total, 0);
    const classAverage = totalPossibleAll > 0 ? Math.round((totalObtainedAll / totalPossibleAll) * 100) : 0;

    let highestMarkRecord = null;
    let lowestMarkRecord = null;
    enrichedMarks.forEach((m) => {
      if (!highestMarkRecord || m.percent > highestMarkRecord.percent) highestMarkRecord = m;
      if (!lowestMarkRecord || m.percent < lowestMarkRecord.percent) lowestMarkRecord = m;
    });

    // ---- PER-STUDENT AGGREGATION — only students with >=1 mark in scope
    // contribute to average/pass-fail/ranking, so a student who simply
    // hasn't been marked yet is never silently counted as a 0%. ----
    const byStudent = {};
    enrichedMarks.forEach((m) => {
      if (!byStudent[m.studentId]) {
        byStudent[m.studentId] = { studentId: m.studentId, studentName: m.studentName, assessmentsCount: 0, totalObtained: 0, totalPossible: 0 };
      }
      const s = byStudent[m.studentId];
      s.assessmentsCount += 1;
      s.totalObtained += m.obtained;
      s.totalPossible += m.total;
    });
    const rankedStudents = Object.values(byStudent)
      .map((s) => ({ ...s, average: s.totalPossible > 0 ? Math.round((s.totalObtained / s.totalPossible) * 100) : 0 }))
      .sort((a, b) => b.average - a.average);

    const passCount = rankedStudents.filter((s) => s.average >= PASS_THRESHOLD_PCT).length;
    const failCount = rankedStudents.filter((s) => s.average < PASS_THRESHOLD_PCT).length;

    const topPerformers = rankedStudents.slice(0, 5).map((s, i) => ({ rank: i + 1, ...s }));

    const rankByStudentId = {};
    rankedStudents.forEach((s, i) => (rankByStudentId[s.studentId] = i + 1));

    // Full roster — every enrolled student, marked or not. Students with
    // no marks in scope get average: null (rendered as "—", never "0%").
    const studentPerformance = users
      .map((u) => {
        const uid = u._id.toString();
        const agg = byStudent[uid];
        return {
          studentId: uid,
          studentName: nameOf(uid),
          assessmentsCount: agg ? agg.assessmentsCount : 0,
          totalObtained: agg ? agg.totalObtained : 0,
          totalPossible: agg ? agg.totalPossible : 0,
          average: agg && agg.totalPossible > 0 ? agg.average ?? Math.round((agg.totalObtained / agg.totalPossible) * 100) : null,
          rank: rankByStudentId[uid] || null,
        };
      })
      .sort((a, b) => {
        if (a.rank && b.rank) return a.rank - b.rank;
        if (a.rank) return -1;
        if (b.rank) return 1;
        return a.studentName.localeCompare(b.studentName);
      });

    // ---- ASSESSMENT PERFORMANCE ----
    const byAssessment = {};
    enrichedMarks.forEach((m) => {
      if (!byAssessment[m.assessmentId]) byAssessment[m.assessmentId] = { totalObtained: 0, totalPossible: 0, percents: [] };
      const a = byAssessment[m.assessmentId];
      a.totalObtained += m.obtained;
      a.totalPossible += m.total;
      a.percents.push(m.percent);
    });
    const assessmentPerformance = filtered
      .map((a) => {
        const agg = byAssessment[a._id.toString()];
        return {
          assessmentId: a._id,
          title: a.title,
          subject: a.subject,
          grade: a.grade,
          classType: a.classType || null,
          month: a.month,
          year: a.year,
          date: a.assessmentDate,
          totalMarks: a.totalMarks,
          marksCount: agg ? agg.percents.length : 0,
          average: agg && agg.totalPossible > 0 ? Math.round((agg.totalObtained / agg.totalPossible) * 100) : 0,
          highest: agg && agg.percents.length ? Math.max(...agg.percents) : 0,
          lowest: agg && agg.percents.length ? Math.min(...agg.percents) : 0,
        };
      })
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    // ---- MONTHLY PERFORMANCE — class-wide weighted average per month,
    // 0-filled for months with no marks (mirrors the Student Results
    // yearly-graph convention). If multiple assessments land in the same
    // month, they're combined as: total obtained ÷ total possible × 100,
    // exactly as specified — never an average-of-averages. ----
    const yearsInScope = filtered.map((a) => a.year).filter(Boolean);
    const targetYear = year ? Number(year) : (yearsInScope.length ? Math.max(...yearsInScope) : new Date().getFullYear());
    const monthlyPerformance = MONTHS.map((monthName) => {
      const monthMarks = enrichedMarks.filter((m) => m.year === targetYear && m.month === monthName);
      const obtained = monthMarks.reduce((s, m) => s + m.obtained, 0);
      const possible = monthMarks.reduce((s, m) => s + m.total, 0);
      return {
        month: monthName,
        average: possible > 0 ? Math.round((obtained / possible) * 100) : 0,
        assessmentsCount: new Set(monthMarks.map((m) => m.assessmentId)).size,
      };
    });

    res.json({
      success: true,
      data: {
        filterOptions,
        appliedFilters: {
          subject: subject || null,
          grade: grade || null,
          classType: classType || null,
          year: year ? Number(year) : null,
          month: month || null,
          assessmentId: assessmentId || null,
        },
        summary: {
          totalStudents: studentIds.length,
          totalAssessments: filtered.length,
          classAverage,
          highestMarkPct: highestMarkRecord?.percent ?? 0,
          lowestMarkPct: lowestMarkRecord?.percent ?? 0,
          passCount,
          failCount,
        },
        highestMarkRecord,
        lowestMarkRecord,
        topPerformers,
        assessmentPerformance,
        monthlyPerformance: { year: targetYear, monthly: monthlyPerformance },
        studentPerformance,
        // Flat, ungrouped list of every individual mark in scope — the
        // same enrichedMarks already computed above, just exposed as-is.
        // Powers the report's per-student/per-assessment line items
        // without a second query.
        detailedMarks: enrichedMarks.slice().sort((a, b) => new Date(b.date) - new Date(a.date)),
      },
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getMarksAnalytics, PASS_THRESHOLD_PCT };
