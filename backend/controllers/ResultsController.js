// Student Results & Monthly Performance — merges the two real result
// sources into one view without touching either one:
//   1. Online Quiz results — reads the EXISTING Submission/Quiz
//      collections exactly as the (already-completed) Quiz module left
//      them. No quiz scoring logic is re-implemented here — this only
//      reads what's already stored.
//   2. Manual Assessment results — the new StudentAssessment/Assessment
//      collections from this module.
// Everything below is read-only aggregation of those two sources.

const Submission = require("../models/Submission");
const StudentAssessment = require("../models/StudentAssessment");

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function deriveMonthYear(date) {
  const d = new Date(date);
  return { month: MONTHS[d.getMonth()], year: d.getFullYear() };
}

// Normalizes a Submission (Online Quiz) into the shared result-item shape.
function fromSubmission(s) {
  const quiz = s.quizId;
  const { month, year } = deriveMonthYear(s.createdAt);
  return {
    source: "quiz",
    id: s._id,
    title: quiz?.title || "Quiz",
    assessmentType: "Online Quiz",
    subject: s.subject,
    grade: s.grade,
    classType: s.classType,
    obtained: s.score,
    total: quiz?.totalMarks || 0,
    date: s.createdAt,
    month,
    year,
    // Passed through as-is (not re-scored) purely so the frontend can
    // keep its existing correct-answer-ratio fallback for the rare quiz
    // with totalMarks: 0 — the exact same display-only logic
    // StudentResult.js already had before this module existed.
    answers: s.answers,
  };
}

// Normalizes a StudentAssessment (Manual Assessment) into the same shape.
function fromStudentAssessment(m) {
  const a = m.assessmentId;
  return {
    source: "assessment",
    id: m._id,
    title: a?.title || "Assessment",
    assessmentType: a?.assessmentType || "Assessment",
    subject: a?.subject,
    grade: a?.grade,
    classType: a?.classType,
    obtained: m.obtainedMarks,
    total: a?.totalMarks || 0,
    date: a?.assessmentDate,
    month: a?.month,
    year: a?.year,
  };
}

async function loadAllItemsForStudent(studentId) {
  const [submissions, marks] = await Promise.all([
    Submission.find({ studentId }).populate("quizId").sort({ createdAt: -1 }),
    StudentAssessment.find({ studentId }).populate("assessmentId").sort({ createdAt: -1 }),
  ]);

  const quizItems = submissions.filter((s) => s.quizId).map(fromSubmission);
  const assessmentItems = marks.filter((m) => m.assessmentId).map(fromStudentAssessment);
  return [...quizItems, ...assessmentItems];
}

// =================================
// UNIFIED RESULTS — GET /api/results/student/:studentId
// Groups the combined quiz + assessment items by subject (the student
// Results display) and — dynamically, on every request, straight from
// the stored records — by Year + Month + Subject (Monthly Summary).
// Never reads a precomputed/cached total; always recalculated here.
// =================================
const getUnifiedResults = async (req, res) => {
  try {
    const allItems = await loadAllItemsForStudent(req.params.studentId);

    const bySubject = {};
    allItems.forEach((item) => {
      const key = item.subject || "Other";
      (bySubject[key] = bySubject[key] || []).push(item);
    });
    Object.values(bySubject).forEach((list) => list.sort((a, b) => new Date(b.date) - new Date(a.date)));

    // Monthly Summary — grouped by Year + Month + Subject, per spec.
    const monthBuckets = {};
    allItems.forEach((item) => {
      const subject = item.subject || "Other";
      const key = `${item.year}-${item.month}-${subject}`;
      if (!monthBuckets[key]) {
        monthBuckets[key] = { year: item.year, month: item.month, subject, items: [] };
      }
      monthBuckets[key].items.push(item);
    });

    const monthly = Object.values(monthBuckets)
      .map((bucket) => {
        const totalObtained = bucket.items.reduce((sum, i) => sum + (i.obtained || 0), 0);
        const totalPossible = bucket.items.reduce((sum, i) => sum + (i.total || 0), 0);
        return {
          year: bucket.year,
          month: bucket.month,
          subject: bucket.subject,
          resultsCount: bucket.items.length,
          totalObtained,
          totalPossible,
          averagePct: totalPossible > 0 ? Math.round((totalObtained / totalPossible) * 100) : 0,
          items: bucket.items,
        };
      })
      .sort((a, b) => (b.year - a.year) || (MONTHS.indexOf(b.month) - MONTHS.indexOf(a.month)) || a.subject.localeCompare(b.subject));

    const subjects = [...new Set(allItems.map((i) => i.subject).filter(Boolean))];

    res.json({ success: true, data: { bySubject, monthly, subjects } });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// YEARLY PERFORMANCE (per subject) — GET /api/results/student/:studentId/yearly?subject=X&year=Y
// One entry per calendar month (Jan-Dec); performancePct is 0 for a
// month with no results, so the yearly graph plots every month on the
// same 0-100 scale instead of leaving a gap.
// =================================
const getYearlyPerformance = async (req, res) => {
  try {
    const { subject, year } = req.query;
    if (!subject) {
      return res.status(400).json({ success: false, message: "subject is required." });
    }
    const targetYear = year ? Number(year) : new Date().getFullYear();

    const allItems = await loadAllItemsForStudent(req.params.studentId);
    const subjectItems = allItems.filter((i) => i.subject === subject && i.year === targetYear);

    const monthly = MONTHS.map((month) => {
      const items = subjectItems.filter((i) => i.month === month);
      const totalObtained = items.reduce((sum, i) => sum + (i.obtained || 0), 0);
      const totalPossible = items.reduce((sum, i) => sum + (i.total || 0), 0);
      return {
        month,
        performancePct: totalPossible > 0 ? Math.round((totalObtained / totalPossible) * 100) : 0,
        itemCount: items.length,
        totalObtained,
        totalPossible,
      };
    });

    res.json({ success: true, data: { subject, year: targetYear, monthly } });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  getUnifiedResults,
  getYearlyPerformance,
};
