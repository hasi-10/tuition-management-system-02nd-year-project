const express = require("express");
const router = express.Router();

const Course = require("../../models/Course/course");

const { handleCourseReschedule } = require("../../utils/sessionScheduler");

// =====================================
// CREATE COURSE
// =====================================
router.post("/", async (req, res) => {
  try {
    // No placeholder Meet link. The real one is created per class session
    // by the Google Calendar event (see utils/sessionScheduler.js); writing
    // a random meet.google.com URL here only produced a link that looked
    // valid but could never be joined.
    const course = new Course({
      ...req.body,
      meetingLink: "",
    });

    await course.save();

    res.status(201).json({
      success: true,
      data: course,
    });

  } catch (err) {
    console.log(err);

    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
});

// =====================================
// GET ALL ACTIVE COURSES (admin overview)
// =====================================
router.get("/", async (req, res) => {
  try {

    const courses = await Course.find({ isActive: true });

    res.json(courses);

  } catch (err) {

    console.log(err);

    res.status(500).json({
      success: false,
      message: err.message,
    });

  }
});

// =====================================
// GET ALL COURSES OF ONE TEACHER
// =====================================
router.get("/teacher/:teacherId", async (req, res) => {
  try {

    const courses = await Course.find({
      teacherId: req.params.teacherId,
      isActive: true,
    });

    res.json(courses);

  } catch (err) {

    console.log(err);

    res.status(500).json({
      success: false,
      message: err.message,
    });

  }
});

// =====================================
// GET ONE COURSE BY ID
// =====================================
router.get("/:id", async (req, res) => {
  try {

    const course = await Course.findById(req.params.id);

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    res.json(course);

  } catch (err) {

    console.log(err);

    res.status(500).json({
      success: false,
      message: err.message,
    });

  }
});

// =====================================
// UPDATE COURSE
// =====================================
router.put("/:id", async (req, res) => {
  try {

    const existing = await Course.findById(req.params.id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    // Only a real reschedule (day/start/end actually changing) regenerates
    // the Meet link — editing the fee or subject shouldn't invalidate a
    // link students may already have.
    const isReschedule =
      (req.body.day !== undefined && req.body.day !== existing.day) ||
      (req.body.startTime !== undefined && req.body.startTime !== existing.startTime) ||
      (req.body.endTime !== undefined && req.body.endTime !== existing.endTime);

    existing.set(req.body);

    // On reschedule the real Calendar event is moved (and its Meet link
    // reused) by handleCourseReschedule below — nothing to regenerate here.

    await existing.save();

    if (isReschedule) {
      // Best-effort — a Calendar/notification hiccup must never fail the
      // course update itself, which has already succeeded above.
      handleCourseReschedule(existing).catch((err) =>
        console.log("Course reschedule follow-up failed:", err.message)
      );
    }

    res.json({
      success: true,
      data: existing,
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      success: false,
      message: err.message,
    });

  }
});

// =====================================
// OPEN / CLOSE MEETING ACCESS (teacher control)
// =====================================
router.put("/:id/meeting-access", async (req, res) => {
  try {

    const course = await Course.findById(req.params.id);

    if (!course) {
      return res.status(404).json({
        success: false,
        message: "Course not found",
      });
    }

    course.meetingOpen = Boolean(req.body.open);
    await course.save();

    res.json({
      success: true,
      data: course,
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      success: false,
      message: err.message,
    });

  }
});

// =====================================
// DELETE COURSE
// =====================================
router.delete("/:id", async (req, res) => {
  try {

    await Course.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: "Course deleted successfully",
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      success: false,
      message: err.message,
    });

  }
});

// =====================================
// GET COURSES BY GRADE
// =====================================

router.get("/grade/:grade", async (req, res) => {
  try {

    const query = {
      grade: req.params.grade,
      isActive: true,
    };

    // A/L batches share a grade across Theory/Revision/Paper Class, so an
    // optional classType narrows it down to the specific class the student
    // (or admin filter) is asking for. O/L requests never send this.
    if (req.query.classType) {
      query.classType = req.query.classType;
    }

    const courses = await Course.find(query);

    res.json(courses);

  } catch (err) {

    console.log(err);

    res.status(500).json({
      success: false,
      message: err.message,
    });

  }
});

module.exports = router;