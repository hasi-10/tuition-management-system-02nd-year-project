const Assessment = require("../models/Assessment");
const StudentAssessment = require("../models/StudentAssessment");
const Course = require("../models/Course/course");
const Enrollment = require("../models/Enrollment/enrollment");
const StudentProfile = require("../models/StudentProfile");
const User = require("../models/User");

// "2026-08-15" -> { month: "August", year: 2026 } — the only place this
// derivation happens; both create and update route through it so
// month/year can never drift from assessmentDate.
function deriveMonthYear(assessmentDate) {
  const d = new Date(assessmentDate);
  return {
    month: d.toLocaleDateString("en-US", { month: "long" }),
    year: d.getFullYear(),
  };
}

// =================================
// CREATE ASSESSMENT (teacher or admin) — POST /api/assessments
// =================================
const createAssessment = async (req, res) => {
  try {
    const { courseId, teacherId, title, assessmentType, totalMarks, assessmentDate, description, createdBy } = req.body;

    if (!courseId || !teacherId || !title || !assessmentType || !totalMarks || !assessmentDate) {
      return res.status(400).json({
        success: false,
        message: "courseId, teacherId, title, assessmentType, totalMarks and assessmentDate are required.",
      });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: "Course not found." });
    }

    const { month, year } = deriveMonthYear(assessmentDate);

    const assessment = await Assessment.create({
      courseId,
      teacherId,
      title,
      assessmentType,
      subject: course.subject,
      grade: course.grade,
      classType: course.classType || null,
      totalMarks,
      assessmentDate,
      month,
      year,
      description: description || "",
      createdBy: createdBy || {},
    });

    res.status(201).json({ success: true, message: "Assessment created successfully", data: assessment });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET ASSESSMENTS FOR A COURSE — GET /api/assessments/course/:courseId
// =================================
const getAssessmentsForCourse = async (req, res) => {
  try {
    const assessments = await Assessment.find({ courseId: req.params.courseId }).sort({ assessmentDate: -1 });
    res.json({ success: true, data: assessments });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET ASSESSMENTS CREATED BY A TEACHER — GET /api/assessments/teacher/:teacherId
// =================================
const getAssessmentsForTeacher = async (req, res) => {
  try {
    const assessments = await Assessment.find({ teacherId: req.params.teacherId }).sort({ assessmentDate: -1 });
    res.json({ success: true, data: assessments });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET ALL ASSESSMENTS (admin) — GET /api/assessments
// =================================
const getAllAssessments = async (req, res) => {
  try {
    const assessments = await Assessment.find().sort({ assessmentDate: -1 });
    res.json({ success: true, data: assessments });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// UPDATE ASSESSMENT (teacher/admin) — PUT /api/assessments/:id
// =================================
const updateAssessment = async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) {
      return res.status(404).json({ success: false, message: "Assessment not found." });
    }

    const { title, assessmentType, totalMarks, assessmentDate, description } = req.body;
    if (title !== undefined) assessment.title = title;
    if (assessmentType !== undefined) assessment.assessmentType = assessmentType;
    if (totalMarks !== undefined) assessment.totalMarks = totalMarks;
    if (description !== undefined) assessment.description = description;
    if (assessmentDate !== undefined) {
      assessment.assessmentDate = assessmentDate;
      const { month, year } = deriveMonthYear(assessmentDate);
      assessment.month = month;
      assessment.year = year;
    }

    await assessment.save();
    res.json({ success: true, message: "Assessment updated successfully", data: assessment });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// DELETE ASSESSMENT (teacher/admin) — DELETE /api/assessments/:id
// Cascades to its marks — no orphaned StudentAssessment rows left behind.
// =================================
const deleteAssessment = async (req, res) => {
  try {
    const assessment = await Assessment.findByIdAndDelete(req.params.id);
    if (!assessment) {
      return res.status(404).json({ success: false, message: "Assessment not found." });
    }

    await StudentAssessment.deleteMany({ assessmentId: assessment._id });

    res.json({ success: true, message: "Assessment deleted successfully" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET ROSTER + MARKS FOR AN ASSESSMENT — GET /api/assessments/:id/roster
// Every actively-enrolled student in the assessment's course, each paired
// with their existing mark if one was already entered (so re-opening the
// Mark Entry page for editing pre-fills instead of starting blank).
// =================================
const getRosterWithMarks = async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) {
      return res.status(404).json({ success: false, message: "Assessment not found." });
    }

    const enrollments = await Enrollment.find({ courseId: assessment.courseId, status: "Active" });
    const studentIds = enrollments.map((e) => e.studentId);

    const [users, profiles, existingMarks] = await Promise.all([
      User.find({ _id: { $in: studentIds } }).select("name email"),
      StudentProfile.find({ userId: { $in: studentIds } }),
      StudentAssessment.find({ assessmentId: assessment._id }),
    ]);

    const profileByUserId = {};
    profiles.forEach((p) => (profileByUserId[p.userId.toString()] = p));
    const markByStudentId = {};
    existingMarks.forEach((m) => (markByStudentId[m.studentId.toString()] = m));

    const roster = users.map((u) => {
      const profile = profileByUserId[u._id.toString()];
      const mark = markByStudentId[u._id.toString()];
      return {
        studentId: u._id,
        studentName: profile?.fullName || u.name,
        email: u.email,
        obtainedMarks: mark ? mark.obtainedMarks : null,
        remarks: mark ? mark.remarks : "",
      };
    });

    res.json({ success: true, data: { assessment, roster } });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// SAVE MARKS (teacher/admin) — POST /api/assessments/:id/marks
// Body: { marks: [{ studentId, obtainedMarks, remarks }], enteredBy }
// One call for the whole roster ("Save Marks") — upserts each row so
// re-saving after edits updates in place instead of duplicating.
// =================================
const saveMarks = async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) {
      return res.status(404).json({ success: false, message: "Assessment not found." });
    }

    const { marks, enteredBy } = req.body;
    if (!Array.isArray(marks) || marks.length === 0) {
      return res.status(400).json({ success: false, message: "marks must be a non-empty array." });
    }

    const invalid = marks.find(
      (m) => m.obtainedMarks === null || m.obtainedMarks === undefined || m.obtainedMarks < 0 || m.obtainedMarks > assessment.totalMarks
    );
    if (invalid) {
      return res.status(400).json({
        success: false,
        message: `Marks must be between 0 and ${assessment.totalMarks}.`,
      });
    }

    await Promise.all(
      marks.map((m) =>
        StudentAssessment.findOneAndUpdate(
          { assessmentId: assessment._id, studentId: m.studentId },
          {
            assessmentId: assessment._id,
            studentId: m.studentId,
            obtainedMarks: m.obtainedMarks,
            remarks: m.remarks || "",
            enteredBy: enteredBy || {},
          },
          { upsert: true, new: true }
        )
      )
    );

    res.json({ success: true, message: "Marks saved successfully" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET ONE STUDENT'S ASSESSMENT RESULTS — GET /api/assessments/student/:studentId
// Raw list (assessment + mark) — the merge with Quiz results into one
// unified view happens in ResultsController.js, not here, so this stays
// reusable on its own.
// =================================
const getStudentAssessmentResults = async (req, res) => {
  try {
    const marks = await StudentAssessment.find({ studentId: req.params.studentId }).populate("assessmentId");
    const results = marks
      .filter((m) => m.assessmentId)
      .map((m) => ({
        _id: m._id,
        assessment: m.assessmentId,
        obtainedMarks: m.obtainedMarks,
        remarks: m.remarks,
        updatedAt: m.updatedAt,
      }));
    res.json({ success: true, data: results });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  createAssessment,
  getAssessmentsForCourse,
  getAssessmentsForTeacher,
  getAllAssessments,
  updateAssessment,
  deleteAssessment,
  getRosterWithMarks,
  saveMarks,
  getStudentAssessmentResults,
  ASSESSMENT_TYPES: Assessment.ASSESSMENT_TYPES,
};
