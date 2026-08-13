const fs = require("fs");
const path = require("path");

const StudyMaterial = require("../models/StudyMaterial");
const MaterialRequest = require("../models/MaterialRequest");
const Course = require("../models/Course/course");
const ClassSession = require("../models/ClassSession");
const Enrollment = require("../models/Enrollment/enrollment");
const Notification = require("../models/Notification");
const Teacher = require("../models/Teacher/teacher");

const MATERIALS_DIR = path.join(__dirname, "..", "uploads", "materials");

// =================================
// UPLOAD STUDY MATERIAL (teacher) — POST /api/study-materials
// One uploaded PDF is the single source of truth for both the soft copy
// and (when hasPrintedVersion is true) the printed copy a student can
// later request; no second file is ever uploaded for printing.
// =================================
const uploadStudyMaterial = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "A PDF file is required." });
    }

    const { courseId, teacherId, lessonTitle, description, hasPrintedVersion } = req.body;

    if (!courseId || !teacherId || !lessonTitle) {
      return res.status(400).json({ success: false, message: "courseId, teacherId and lessonTitle are required." });
    }

    // Course info is never duplicated by hand — subject/grade/classType are
    // read from the real Course document, same denormalization convention
    // already used by Payment/Quiz/Submission.
    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: "Course not found." });
    }

    const material = await StudyMaterial.create({
      courseId,
      teacherId,
      subject: course.subject,
      grade: course.grade,
      classType: course.classType || null,
      lessonTitle,
      description: description || "",
      pdfUrl: req.file.filename,
      fileName: req.file.originalname,
      hasPrintedVersion: hasPrintedVersion === "true" || hasPrintedVersion === true,
    });

    // Notify every actively-enrolled student in this course.
    const enrollments = await Enrollment.find({ courseId, status: "Active" });
    if (enrollments.length) {
      await Notification.insertMany(
        enrollments.map((e) => ({
          studentId: e.studentId,
          recipientRole: "student",
          type: "StudyMaterialUploaded",
          title: "New Study Material Uploaded",
          message: `"${lessonTitle}" was uploaded for ${course.subject} (${course.grade}).`,
          courseId,
          materialId: material._id,
        }))
      );
    }

    res.status(201).json({ success: true, message: "Study material uploaded successfully", data: material });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET MATERIALS FOR A COURSE — GET /api/study-materials/course/:courseId
// Used by both the student's Study Materials page (?studentId=... — the
// requireActiveCourseAccess middleware already gated this before it ever
// reaches here) and the teacher/admin viewing their own course's list
// (no studentId query param, so the gate passed through untouched).
// =================================
const getMaterialsForCourse = async (req, res) => {
  try {
    const materials = await StudyMaterial.find({ courseId: req.params.courseId }).sort({ createdAt: -1 });
    res.json({ success: true, data: materials });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET MATERIALS UPLOADED BY A TEACHER — GET /api/study-materials/teacher/:teacherId
// =================================
const getMaterialsForTeacher = async (req, res) => {
  try {
    const materials = await StudyMaterial.find({ teacherId: req.params.teacherId }).sort({ createdAt: -1 });
    res.json({ success: true, data: materials });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET ALL MATERIALS (admin) — GET /api/study-materials
// StudyMaterial itself never stored a denormalized teacherName (neither
// the model nor the Teacher upload form ever set one), so the uploader's
// display name is resolved here via the existing teacherId reference —
// reusing that relationship, not adding a new field. A manual lookup map
// is used instead of .populate() (StudyMaterial.teacherId's ref string
// is "Teacher", but the model is actually registered lowercase as
// "teacher" — a pre-existing mismatch elsewhere in this codebase, left
// alone rather than touching the model; this matches the same
// find-by-ids-then-map pattern already used throughout the backend).
// =================================
const getAllMaterials = async (req, res) => {
  try {
    const materials = await StudyMaterial.find().sort({ createdAt: -1 });

    const teacherIds = [...new Set(materials.map((m) => m.teacherId?.toString()).filter(Boolean))];
    const teachers = await Teacher.find({ _id: { $in: teacherIds } }).select("name");
    const teacherNameById = {};
    teachers.forEach((t) => (teacherNameById[t._id.toString()] = t.name));

    const data = materials.map((m) => {
      const obj = m.toObject();
      obj.teacherName = teacherNameById[m.teacherId?.toString()] || "Teacher";
      return obj;
    });

    res.json({ success: true, data });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET ONE MATERIAL BY ID — GET /api/study-materials/:id
// =================================
const getMaterialById = async (req, res) => {
  try {
    const material = await StudyMaterial.findById(req.params.id);
    if (!material) {
      return res.status(404).json({ success: false, message: "Study material not found." });
    }
    res.json({ success: true, data: material });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// UPDATE STUDY MATERIAL (teacher/admin) — PUT /api/study-materials/:id
// A new PDF is optional — editing the title/description/printed flag
// doesn't require re-uploading the file.
// =================================
const updateStudyMaterial = async (req, res) => {
  try {
    const material = await StudyMaterial.findById(req.params.id);
    if (!material) {
      return res.status(404).json({ success: false, message: "Study material not found." });
    }

    const { lessonTitle, description, hasPrintedVersion } = req.body;
    if (lessonTitle !== undefined) material.lessonTitle = lessonTitle;
    if (description !== undefined) material.description = description;
    if (hasPrintedVersion !== undefined) {
      material.hasPrintedVersion = hasPrintedVersion === "true" || hasPrintedVersion === true;
    }

    if (req.file) {
      // Replacing the PDF — remove the old file from disk so uploads/
      // doesn't accumulate orphaned copies.
      const oldPath = path.join(MATERIALS_DIR, material.pdfUrl);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      material.pdfUrl = req.file.filename;
      material.fileName = req.file.originalname;
    }

    await material.save();
    res.json({ success: true, message: "Study material updated successfully", data: material });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// DELETE STUDY MATERIAL (teacher/admin) — DELETE /api/study-materials/:id
// =================================
const deleteStudyMaterial = async (req, res) => {
  try {
    const material = await StudyMaterial.findByIdAndDelete(req.params.id);
    if (!material) {
      return res.status(404).json({ success: false, message: "Study material not found." });
    }

    const filePath = path.join(MATERIALS_DIR, material.pdfUrl);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

    res.json({ success: true, message: "Study material deleted successfully" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// VIEW PDF (student, gated) — GET /api/study-materials/:id/view?studentId=...
// requireActiveCourseAccess already ran (its resolver looks the material
// up to find courseId) — this just streams the file.
// =================================
const viewMaterial = async (req, res) => {
  try {
    const material = await StudyMaterial.findById(req.params.id);
    if (!material) {
      return res.status(404).json({ success: false, message: "Study material not found." });
    }

    const filePath = path.join(MATERIALS_DIR, material.pdfUrl);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: "File missing on server." });
    }

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "inline");
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// DOWNLOAD PDF (student, gated) — GET /api/study-materials/:id/download?studentId=...
// =================================
const downloadMaterial = async (req, res) => {
  try {
    const material = await StudyMaterial.findById(req.params.id);
    if (!material) {
      return res.status(404).json({ success: false, message: "Study material not found." });
    }

    const filePath = path.join(MATERIALS_DIR, material.pdfUrl);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: "File missing on server." });
    }

    const downloadName = material.fileName || `${material.lessonTitle}.pdf`;
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${downloadName.replace(/"/g, "")}"`);
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// ADMIN OVERVIEW — GET /api/study-materials/admin/overview
// One row per course: real material count, real recording count (reuses
// the same ClassSession.recordingUrl check the Recording module already
// uses — no second recordings system), real printed-request count.
// Powers AdminStudyMaterials.js without hardcoding any of it.
// =================================
const getAdminOverview = async (req, res) => {
  try {
    const [materials, requests, sessionsWithRecordings, activeCourses] = await Promise.all([
      StudyMaterial.find(),
      MaterialRequest.find(),
      ClassSession.find({ recordingUrl: { $ne: "" } }).select("courseId"),
      Course.find({ isActive: true }),
    ]);

    // Every currently-active course is shown (including ones with zero
    // uploads yet, so admin can see the gap) — plus any course that has
    // real materials/requests even if it's since been deactivated, so
    // uploaded content is never silently dropped from "view all".
    const materialCourseIds = materials.map((m) => m.courseId.toString());
    const requestCourseIds = requests.map((r) => r.courseId.toString());
    const activeCourseIds = activeCourses.map((c) => c._id.toString());
    const extraCourseIds = [...new Set([...materialCourseIds, ...requestCourseIds])].filter(
      (id) => !activeCourseIds.includes(id)
    );
    const extraCourses = extraCourseIds.length ? await Course.find({ _id: { $in: extraCourseIds } }) : [];
    const courses = [...activeCourses, ...extraCourses];

    const countBy = (list, keyFn) => {
      const map = {};
      list.forEach((item) => {
        const key = keyFn(item);
        if (!key) return;
        map[key] = (map[key] || 0) + 1;
      });
      return map;
    };

    const materialCounts = countBy(materials, (m) => m.courseId.toString());
    const requestCounts = countBy(requests, (r) => r.courseId.toString());
    const recordingCounts = countBy(sessionsWithRecordings, (s) => s.courseId.toString());

    const overview = courses.map((course) => ({
      id: course._id,
      className: `${course.subject} (${course.grade}${course.classType ? ` – ${course.classType}` : ""})`,
      teacher: course.teacherName,
      subject: course.subject,
      grade: course.grade,
      classType: course.classType || null,
      documents: materialCounts[course._id.toString()] || 0,
      recordings: recordingCounts[course._id.toString()] || 0,
      printed: requestCounts[course._id.toString()] || 0,
    }));

    res.json({ success: true, data: overview });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  uploadStudyMaterial,
  getMaterialsForCourse,
  getMaterialsForTeacher,
  getAllMaterials,
  getMaterialById,
  updateStudyMaterial,
  deleteStudyMaterial,
  viewMaterial,
  downloadMaterial,
  getAdminOverview,
};
