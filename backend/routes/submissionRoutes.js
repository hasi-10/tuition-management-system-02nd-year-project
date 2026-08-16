const express = require("express");
const router = express.Router();

const Submission = require("../models/Submission");
const Teacher = require("../models/Teacher/teacher");
const Quiz = require("../models/Quiz");
const requireActivePayment = require("../middleware/requireActivePayment");
const requireActiveCourseAccess = require("../middleware/requireActiveCourseAccess");
const { requireAuth } = require("../middleware/auth");
const { courseIdForSubjectGrade } = require("../utils/courseLookup");

const QUIZ_EXPIRED =
  "Your monthly payment for this course has expired. Please renew your payment to attempt quizzes.";

// The course a quiz belongs to, matched on teacher + subject + grade +
// classType (a Quiz carries no courseId of its own).
const quizCourseIdFromBody = async (req) => {
  const quiz = await Quiz.findById(req.body?.quizId);
  if (!quiz) return null;
  return courseIdForSubjectGrade({
    subject: quiz.subject,
    grade: quiz.grade,
    classType: quiz.classType,
    teacherId: quiz.teacherId,
  });
};

// =====================================================
// SUBMIT QUIZ (ONLY ONE ATTEMPT)
// =====================================================
// requireAuth so the attempt is attributed to the JWT's student, and the
// payment gate is scoped to the quiz's own course.
router.post(
  "/",
  requireAuth,
  requireActiveCourseAccess(quizCourseIdFromBody, { message: QUIZ_EXPIRED }),
  async (req, res) => {
  try {

    const {
      quizId,
      studentEmail,
    } = req.body;

    // A student always submits as themselves: the id comes from the verified
    // JWT, not the request body, so an attempt cannot be filed under (or
    // consume the single allowed attempt of) another student.
    const studentId = req.user?.role === "student" ? req.user.id : req.body.studentId;

    if (!quizId || !studentId || !studentEmail) {
      return res.status(400).json({
        message: "Missing required data",
      });
    }

    // Already attempted?
    const existing = await Submission.findOne({
      quizId,
      studentId,
    });

    if (existing) {
      return res.status(400).json({
        message: "Already attempted this quiz",
      });
    }

    const submission = await Submission.create(req.body);

    res.status(201).json({
      success: true,
      message: "Quiz submitted successfully",
      submission,
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      success: false,
      message: err.message,
    });

  }
});

// =====================================================
// CHECK WHETHER STUDENT HAS ALREADY ATTEMPTED
// =====================================================
router.get("/check/:quizId/:studentId", async (req, res) => {
  try {

    const submission = await Submission.findOne({
      quizId: req.params.quizId,
      studentId: req.params.studentId,
    });

    res.json({
      attempted: !!submission,
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: err.message,
    });

  }
});

// =====================================================
// GET ALL RESULTS (SUBMISSIONS) OF A STUDENT, GROUPED BY TEACHER
//
// SECURITY: the URL's :studentId is kept only so existing callers (e.g.
// StudentDashboard.js, which always requests its own id) don't need to
// change — it is never actually trusted. The real identity comes from
// the verified JWT (requireAuth -> req.user.id), so a student can no
// longer view another student's results by editing this URL.
// =====================================================
router.get(
  "/student/:studentId",
  requireAuth,
  requireActivePayment(),
  async (req, res) => {
  try {

    const studentId = req.user.id;

    const submissions = await Submission.find({
      studentId,
    })
      .populate("quizId")
      .sort({ createdAt: -1 });

    const teacherIds = [
      ...new Set(
        submissions.map((s) => s.teacherId?.toString()).filter(Boolean)
      ),
    ];

    const teachers = await Teacher.find({ _id: { $in: teacherIds } });
    const teacherMap = {};
    teachers.forEach((t) => {
      teacherMap[t._id.toString()] = t;
    });

    const results = submissions.map((s) => ({
      _id: s._id,
      quiz: s.quizId,
      teacher: teacherMap[s.teacherId?.toString()] || null,
      subject: s.subject,
      grade: s.grade,
      classType: s.classType || null,
      answers: s.answers,
      score: s.score,
      timeTaken: s.timeTaken || "",
      createdAt: s.createdAt,
    }));

    res.json(results);

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: err.message,
    });

  }
});

// =====================================================
// DELETE A RESULT (SUBMISSION)
// =====================================================
router.delete("/:id", async (req, res) => {
  try {

    const submission = await Submission.findByIdAndDelete(req.params.id);

    if (!submission) {
      return res.status(404).json({
        message: "Result not found",
      });
    }

    res.json({
      success: true,
      message: "Result deleted successfully",
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: err.message,
    });

  }
});

// =====================================================
// GET ALL SUBMISSIONS OF A QUIZ
// =====================================================
router.get("/:quizId", async (req, res) => {
  try {

    const submissions = await Submission.find({
      quizId: req.params.quizId,
    }).sort({
      createdAt: -1,
    });

    res.json(submissions);

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: err.message,
    });

  }
});

// =====================================================
// GET ONE QUIZ ATTEMPT'S FULL QUESTION-BY-QUESTION REVIEW
// GET /api/submissions/:id/review?studentId=<id>
//
// Student Quiz Results — "review this specific attempt" feature. Reuses
// the Submission's own stored answers (selectedAnswer/correctAnswer) and
// the Quiz's stored per-question options exactly as saved at attempt
// time — nothing here re-scores or recalculates a question's
// correctness differently from how it was already decided at submit
// time (QuizQuestions.js: selectedAnswer === correctAnswer).
//
// SECURITY: a student may only review their OWN attempt. The submission
// is looked up by :id, then its real, stored studentId is compared
// against the studentId supplied by the caller — changing the :id in the
// URL to someone else's submission is rejected unless the caller's own
// studentId also happens to match that submission's owner (it won't).
// =====================================================
router.get(
  "/:id/review",
  requireActivePayment((req) => (req.query.studentId ? { studentId: req.query.studentId } : null)),
  async (req, res) => {
    try {
      const submission = await Submission.findById(req.params.id).populate("quizId");
      if (!submission) {
        return res.status(404).json({ success: false, message: "Result not found." });
      }

      const requestedStudentId = req.query.studentId;
      if (!requestedStudentId || submission.studentId.toString() !== requestedStudentId) {
        return res.status(403).json({ success: false, message: "You are not allowed to view this result." });
      }

      // quizId may be null if the quiz was later deleted — the
      // submission's own saved answers are still the source of truth.
      const quiz = submission.quizId;
      const quizQuestions = quiz?.questions || [];
      const questionByText = {};
      quizQuestions.forEach((q) => {
        questionByText[q.question] = q;
      });

      // Submission.answers only stores each option's full text, not its
      // letter — matched here (by exact question text) against the
      // quiz's own stored optionA-D purely to relabel that same stored
      // text as "A. ...", never to re-derive correctness.
      const letterFor = (q, value) => {
        if (!q || !value) return null;
        const options = { A: q.optionA, B: q.optionB, C: q.optionC, D: q.optionD };
        const match = Object.entries(options).find(([, v]) => v === value);
        return match ? match[0] : null;
      };

      const questions = submission.answers.map((a, i) => {
        const q = questionByText[a.question];
        const isCorrect = !!a.selectedAnswer && a.selectedAnswer === a.correctAnswer;
        return {
          number: i + 1,
          question: a.question,
          selectedAnswer: a.selectedAnswer || null,
          selectedLetter: letterFor(q, a.selectedAnswer),
          correctAnswer: a.correctAnswer,
          correctLetter: letterFor(q, a.correctAnswer),
          isCorrect,
          // Every question contributes exactly 1 to submission.score
          // (see QuizQuestions.js's own scoring loop) — mirrored here,
          // not recalculated with any different weighting.
          marksAwarded: isCorrect ? 1 : 0,
          marksPossible: 1,
        };
      });

      const correctCount = questions.filter((q) => q.isCorrect).length;
      const wrongCount = questions.length - correctCount;
      const total = quiz?.totalMarks || questions.length;
      const percentage = total > 0 ? Math.round((submission.score / total) * 100) : 0;

      res.json({
        success: true,
        data: {
          submissionId: submission._id,
          quizTitle: quiz?.title || "Quiz",
          subject: submission.subject,
          grade: submission.grade,
          classType: submission.classType,
          assessmentType: "Online Quiz",
          attemptDate: submission.createdAt,
          timeTaken: submission.timeTaken || "",
          totalQuestions: questions.length,
          correctCount,
          wrongCount,
          score: submission.score,
          total,
          percentage,
          questions,
        },
      });
    } catch (err) {
      console.log(err);
      res.status(500).json({ success: false, message: err.message });
    }
  }
);

// =====================================================
// GET ONE SUBMISSION
// =====================================================
router.get("/view/:id", async (req, res) => {
  try {

    const submission = await Submission.findById(req.params.id);

    if (!submission) {
      return res.status(404).json({
        message: "Submission not found",
      });
    }

    res.json(submission);

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: err.message,
    });

  }
});

module.exports = router;