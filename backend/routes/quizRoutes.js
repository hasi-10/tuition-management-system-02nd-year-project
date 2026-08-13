const express = require("express");
const router = express.Router();
const User = require("../models/User");
const Quiz = require("../models/Quiz");
const Enrollment = require("../models/Enrollment/enrollment");
const requireActivePayment = require("../middleware/requireActivePayment");
const { requireAuth, requireRole } = require("../middleware/auth");

// =====================================================
// GET QUIZ FOR STUDENT USING ENROLLMENT
// =====================================================
router.get("/student/:enrollmentId/:email", requireActivePayment((req) => ({ email: req.params.email })), async (req, res) => {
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

// Student's monthly access expired?
if (enrollment.status !== "Active") {
  return res.status(403).json({
    message: "Your monthly access has expired. Please renew your payment.",
  });
}

// Security check
// Security check
const student = await User.findById(enrollment.studentId);

if (!student || student.email !== email) {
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
    });

    res.json(quizzes);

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
router.get("/:id", async (req, res) => {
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