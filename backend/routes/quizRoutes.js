const express = require("express");
const router = express.Router();
const User = require("../models/User");
const Quiz = require("../models/Quiz");
const Submission = require("../models/Submission");
const Enrollment = require("../models/Enrollment/enrollment");
const requireActiveCourseAccess = require("../middleware/requireActiveCourseAccess");
const { requireAuth, requireRole, attachUserIfPresent } = require("../middleware/auth");
const { courseIdForSubjectGrade } = require("../utils/courseLookup");

const QUIZ_EXPIRED =
  "Your monthly payment for this course has expired. Please renew your payment to access quizzes.";

// A Quiz identifies its class the same way a Recording does — by teacher +
// subject + grade + classType — so the course is resolved that way.
const quizCourseId = async (req) => {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) return null;
  return courseIdForSubjectGrade({
    subject: quiz.subject,
    grade: quiz.grade,
    classType: quiz.classType,
    teacherId: quiz.teacherId,
  });
};

// =====================================================
// GET QUIZ FOR STUDENT USING ENROLLMENT
// =====================================================
// requireAuth + the per-course gate: the :email param is caller-supplied and
// was the only thing tying this request to a student, so an expired student
// could pass a paid classmate's enrollmentId and email and read their quiz.
// Identity now comes from the JWT, and the payment check is scoped to the
// enrollment's own course rather than "any active payment".
router.get(
  "/student/:enrollmentId/:email",
  requireAuth,
  requireActiveCourseAccess(
    async (req) => {
      const enrollment = await Enrollment.findById(req.params.enrollmentId);
      return enrollment ? enrollment.courseId : null;
    },
    { message: "Your monthly payment for this course has expired. Please renew your payment to access quizzes." }
  ),
  async (req, res) => {
  try {
    const { enrollmentId, email } = req.params;

    const enrollment = await Enrollment.findById(enrollmentId)
  .populate("courseId");

    console.log("========== ENROLLMENT ==========");
    console.log(enrollment);




if (!enrollment) {
  return res.json(null);
}



if (!enrollment.courseId) {
  return res.status(404).json({
    message: "Course not found.",
  });
}

// Whether the payment is still current is decided by the route's
// requireActiveCourseAccess gate above (computed from the clock), so the
// stored Enrollment.status is no longer consulted for expiry here.

// This enrollment must belong to the caller. Compared against the verified
// JWT rather than the :email URL param, which the caller controls.
if (req.user?.role === "student" && String(enrollment.studentId) !== String(req.user.id)) {
  return res.status(403).json({
    message: "Unauthorized",
  });
}

console.log("========== COURSE ==========");
console.log(enrollment.courseId);

console.log("Teacher ID :", enrollment.courseId.teacherId);
console.log("Subject :", enrollment.courseId.subject);
console.log("Grade :", enrollment.courseId.grade);




  


    

const quiz = await Quiz.findOne({
  teacherId: enrollment.courseId.teacherId,
  subject: enrollment.courseId.subject.trim(),
  grade: enrollment.courseId.grade.trim(),
  // A/L batches share a grade across Theory/Revision/Paper Class, so this
  // makes sure a student only gets the quiz for their own class type
  // (both sides are null/undefined for O/L courses, so this is a no-op there)
  classType: enrollment.courseId.classType || null,
  status: "Active",
}).sort({
  createdAt: -1,
});




    console.log("Searching Quiz For Course:");
    console.log(enrollment.courseId);

    console.log("Quiz Found :", quiz);

    console.log("========== QUIZ ==========");
    console.log(quiz);




    
if (!quiz) {
  return res.status(404).json({
    message: "No active quiz available.",
  });
}

    res.json(quiz);

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: err.message,
    });

  }
});

// =====================================================
// CREATE QUIZ — Teacher and Admin both use this same endpoint/controller/
// model (no duplicate route, no separate Admin quiz collection).
// requireAuth reads the real JWT issued at login; requireRole checks the
// role embedded in that token, not anything client-supplied — a student
// calling this directly gets 401/403, same as the recording-upload route.
// =====================================================
router.post("/", requireAuth, requireRole("teacher", "admin"), async (req, res) => {
  try {

    const quiz = new Quiz({
      ...req.body,

      subject: req.body.subject?.trim(),
      grade: req.body.grade?.trim(),
      classType: req.body.classType || null,

      status: "Active",
    });

    await quiz.save();

    res.status(201).json({
      success: true,
      message: "Quiz created successfully",
      quiz,
    });

  } catch (err) {

    console.log("========== CREATE QUIZ ERROR ==========");
    console.log(err);

    res.status(500).json({
      success: false,
      message: err.message,
    });

  }
});

// =====================================================
// GET QUIZ USING CLASS ID
// =====================================================
router.get("/class/:classId", async (req, res) => {
  try {

    const quiz = await Quiz.findOne({
      classId: req.params.classId,
      status: "Active",
    }).sort({
      createdAt: -1,
    });

    res.json(quiz);

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: err.message,
    });

  }
});

// =====================================================
// GET ALL QUIZZES OF A TEACHER
// =====================================================
router.get("/teacher/:teacherId", async (req, res) => {
  try {

    const quizzes = await Quiz.find({
      teacherId: req.params.teacherId,
    }).sort({
      createdAt: -1,
    }).lean();

    // The Results page shows each quiz's result summary (how many students
    // submitted and their average). Those are NOT stored on the Quiz — they
    // are derived from the existing Submission collection, which is why the
    // page previously showed "--%" and 0 students for every quiz.
    //
    // One aggregate for all of this teacher's quizzes rather than a query per
    // quiz. Purely ADDITIVE: the quiz objects are returned exactly as before
    // with three extra fields, so TeacherQuizzes.js (the other consumer of
    // this endpoint) is unaffected.
    const quizIds = quizzes.map((q) => q._id);

    const stats = quizIds.length
      ? await Submission.aggregate([
          { $match: { quizId: { $in: quizIds } } },
          {
            $project: {
              quizId: 1,
              score: 1,
              answered: { $size: { $ifNull: ["$answers", []] } },
            },
          },
          {
            $group: {
              _id: "$quizId",
              totalStudents: { $sum: 1 },
              // Percentage per submission, averaged. Uses the submission's own
              // answer count as the denominator so this matches exactly what
              // the per-quiz submissions page shows for each student.
              averageScore: {
                $avg: {
                  $cond: [
                    { $gt: ["$answered", 0] },
                    { $multiply: [{ $divide: ["$score", "$answered"] }, 100] },
                    0,
                  ],
                },
              },
            },
          },
        ])
      : [];

    const statsByQuiz = new Map(stats.map((s) => [String(s._id), s]));

    const withResults = quizzes.map((q) => {
      const s = statsByQuiz.get(String(q._id));
      return {
        ...q,
        totalStudents: s ? s.totalStudents : 0,
        averageScore: s ? Math.round(s.averageScore) : 0,
        // Stored totalMarks is 0 on every existing quiz, so fall back to the
        // real total from the questions themselves.
        totalMarks:
          q.totalMarks ||
          (q.questions || []).reduce((sum, question) => sum + (question.marks || 1), 0),
      };
    });

    res.json(withResults);

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: "Failed to fetch teacher quizzes",
    });

  }
});

// =====================================================
// GET TEACHER QUIZZES BY GRADE
// =====================================================
router.get("/teacher/:teacherId/grade/:grade", async (req, res) => {
  try {

    const query = {
      teacherId: req.params.teacherId,
      grade: req.params.grade,
    };

    if (req.query.classType) {
      query.classType = req.query.classType;
    }

    const quizzes = await Quiz.find(query).sort({
      createdAt: -1,
    });

    res.json(quizzes);

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: err.message,
    });

  }
});

// =====================================================
// GET QUIZ BY ID
// =====================================================
// Gated for students: this returns the full quiz including its questions,
// so an expired student must not be able to fetch it by id. Teachers and
// admins pass straight through (the middleware ignores non-students).
router.get("/:id", attachUserIfPresent, requireActiveCourseAccess(quizCourseId, { message: QUIZ_EXPIRED }), async (req, res) => {
  try {

    const quiz = await Quiz.findById(req.params.id);

    if (!quiz) {
      return res.status(404).json({
        message: "Quiz not found",
      });
    }

    res.json(quiz);

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: "Server Error",
    });

  }
});

// =====================================================
// UPDATE QUIZ
// =====================================================
router.put("/:id", async (req, res) => {
  try {

    const quiz = await Quiz.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
      }
    );

    if (!quiz) {
      return res.status(404).json({
        message: "Quiz not found",
      });
    }

    res.json({
      success: true,
      message: "Quiz updated successfully",
      quiz,
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: err.message,
    });

  }
});

// =====================================================
// DELETE QUIZ
// =====================================================
router.delete("/:id", async (req, res) => {
  try {

    const quiz = await Quiz.findByIdAndDelete(req.params.id);

    if (!quiz) {
      return res.status(404).json({
        message: "Quiz not found",
      });
    }

    res.json({
      success: true,
      message: "Quiz deleted successfully",
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: err.message,
    });

  }
});

module.exports = router;