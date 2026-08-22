const mongoose = require("mongoose");
const TeacherRequest = require("../models/TeacherRequest");
const driveStorage = require("../utils/driveStorage");
const Teacher = require("../models/Teacher/teacher");
const User = require("../models/User");
const StudentProfile = require("../models/StudentProfile");
const Enrollment = require("../models/Enrollment/enrollment");

// =================================
// CREATE REQUEST (teacher -> admin, OR student -> admin/teacher)
// Sender identity ALWAYS comes from the verified JWT (req.user), never
// from the request body — a caller cannot claim to be a different
// teacher/student by sending a different id in the form data.
// =================================
const createRequest = async (req, res) => {
  try {
    const { requestType, title, description, priority, recipientRole, recipientTeacherId } = req.body;

    if (!requestType || !title || !title.trim()) {
      return res.status(400).json({ success: false, message: "requestType and title are required." });
    }

    let senderFields;

    if (req.user.role === "teacher") {
      const teacher = await Teacher.findOne({ userId: req.user.id });
      if (!teacher) {
        return res.status(404).json({ success: false, message: "Teacher profile not found." });
      }
      // Existing behavior, unchanged: a teacher's request always goes to Admin.
      senderFields = {
        senderRole: "teacher",
        teacherId: teacher._id,
        teacherName: teacher.name,
        recipientRole: "admin",
      };
    } else if (req.user.role === "student") {
      const [user, profile] = await Promise.all([
        User.findById(req.user.id),
        StudentProfile.findOne({ userId: req.user.id }),
      ]);
      const studentName = profile?.fullName || user?.name || "";
      senderFields = { senderRole: "student", studentId: req.user.id, studentName };

      if (recipientRole === "teacher") {
        if (!recipientTeacherId) {
          return res.status(400).json({ success: false, message: "Please choose a teacher." });
        }
        // The student may only message a teacher who actually teaches one
        // of their own actively-enrolled courses — verified here, never
        // trusted from the dropdown selection alone.
        const enrollments = await Enrollment.find({ studentId: req.user.id, status: "Active" }).populate("courseId");
        const validTeacherIds = new Set(
          enrollments.filter((e) => e.courseId).map((e) => e.courseId.teacherId.toString())
        );
        if (!validTeacherIds.has(recipientTeacherId)) {
          return res.status(403).json({ success: false, message: "You can only send requests to teachers of your enrolled classes." });
        }
        const teacher = await Teacher.findById(recipientTeacherId);
        senderFields.recipientRole = "teacher";
        senderFields.recipientTeacherId = recipientTeacherId;
        senderFields.recipientTeacherName = teacher?.name || "";
      } else {
        senderFields.recipientRole = "admin";
      }
    } else {
      return res.status(403).json({ success: false, message: "Only teachers and students can create requests." });
    }

    // Phase 4: the attachment goes to Google Drive rather than
    // backend/uploads/. Uploaded and verified BEFORE the request is created,
    // so a Drive failure means no request is created pointing at a file that
    // does not exist — the sender simply sees the error and can retry.
    //
    // The id is pre-generated so the file can be tagged with the request it
    // belongs to, matching how study-material uploads already work.
    // This ONE collection carries both directions of request: teacher -> admin
    // (the original) and student -> admin/teacher. The attachment therefore
    // goes to whichever centralized folder matches who actually sent it, so
    // "Teacher Requests" holds teachers' files and "Student Requests" holds
    // students'. Both are flat — no folder per person.
    const requestId = new mongoose.Types.ObjectId();
    const sentByStudent = senderFields.senderRole === "student";

    let stored = null;
    if (req.file) {
      try {
        stored = await driveStorage.storeFile({
          buffer: req.file.buffer,
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          folder: sentByStudent ? "studentRequests" : "teacherRequests",
          ownerId: sentByStudent
            ? senderFields.studentId
            : senderFields.teacherId || req.user.id,
          recordId: requestId,
          kind: sentByStudent ? "student-request-attachment" : "teacher-request-attachment",
          uploadedBy: req.user.id,
        });
      } catch (driveErr) {
        console.log("[teacher-requests] Drive upload failed:", driveErr.message);
        return res.status(502).json({
          success: false,
          message: "Unable to upload the attachment to Google Drive. Please try again.",
        });
      }
    }

    const request = await TeacherRequest.create({
      _id: requestId,
      ...senderFields,
      requestType,
      title,
      description,
      priority,
      // Both written: attachmentFile is what the resolver reads, attachment
      // keeps the legacy readers working.
      attachment: stored ? stored.fileName : "",
      ...(stored ? { attachmentFile: stored.meta } : {}),
    });

    res.status(201).json({
      success: true,
      message: "Request submitted successfully",
      data: request,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// =================================
// GET REQUESTS SENT BY THE LOGGED-IN TEACHER (Teacher -> Admin, unchanged
// direction) — identity resolved from the JWT; the :teacherId in the URL
// is accepted for backward compatibility but never trusted.
// =================================
const getRequestsByTeacher = async (req, res) => {
  try {
    const teacher = await Teacher.findOne({ userId: req.user.id });
    if (!teacher) return res.json({ success: true, data: [] });

    const requests = await TeacherRequest.find({ senderRole: "teacher", teacherId: teacher._id }).sort({
      createdAt: -1,
    });

    res.json({
      success: true,
      data: requests,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// =================================
// GET THE LOGGED-IN TEACHER'S INBOX — Student -> Teacher requests
// directed at their own classes only.
// =================================
const getTeacherInbox = async (req, res) => {
  try {
    const teacher = await Teacher.findOne({ userId: req.user.id });
    if (!teacher) return res.json({ success: true, data: [] });

    const requests = await TeacherRequest.find({
      recipientRole: "teacher",
      recipientTeacherId: teacher._id,
    }).sort({ createdAt: -1 });

    res.json({ success: true, data: requests });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// =================================
// GET THE LOGGED-IN STUDENT'S OWN REQUESTS
// =================================
const getRequestsByStudent = async (req, res) => {
  try {
    const requests = await TeacherRequest.find({ senderRole: "student", studentId: req.user.id }).sort({
      createdAt: -1,
    });
    res.json({ success: true, data: requests });
  } catch (error) {
    console.log(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// =================================
// GET ALL REQUESTS DIRECTED AT ADMIN (admin) — covers both the existing
// Teacher -> Admin requests and the new Student -> Admin ones; never
// includes Student -> Teacher requests (those stay private to that
// teacher, matching the spec's Admin table example).
// =================================
const getAllRequests = async (req, res) => {
  try {
    const requests = await TeacherRequest.find({ recipientRole: "admin" }).sort({ createdAt: -1 });

    res.json({
      success: true,
      data: requests,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// =================================
// GET ONE REQUEST — with real ownership enforcement. A student may only
// open their own request; a teacher only one they sent or one sent to
// them; admin may open any. This is the check that keeps
// /requests/OTHER_STUDENTS_REQUEST_ID from leaking anything.
// =================================
const getRequestById = async (req, res) => {
  try {
    const request = await TeacherRequest.findById(req.params.id);

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Request not found",
      });
    }

    if (req.user.role === "student") {
      if (request.senderRole !== "student" || request.studentId?.toString() !== req.user.id) {
        return res.status(403).json({ success: false, message: "You can only view your own request." });
      }
    } else if (req.user.role === "teacher") {
      const teacher = await Teacher.findOne({ userId: req.user.id });
      const ownSent = teacher && request.senderRole === "teacher" && request.teacherId?.toString() === teacher._id.toString();
      const ownInbox = teacher && request.recipientRole === "teacher" && request.recipientTeacherId?.toString() === teacher._id.toString();
      if (!ownSent && !ownInbox) {
        return res.status(403).json({ success: false, message: "You can only view requests related to your own classes." });
      }
    }
    // admin: no further restriction

    res.json({
      success: true,
      data: request,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// =================================
// UPDATE STATUS + REPLY (admin: any request directed at admin; teacher:
// only a request directed at THEM). A student can never reach this route
// (requireRole excludes "student" entirely).
// =================================
const updateRequestStatus = async (req, res) => {
  try {
    const { status, adminComment } = req.body;

    const request = await TeacherRequest.findById(req.params.id);

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Request not found",
      });
    }

    if (req.user.role === "teacher") {
      const teacher = await Teacher.findOne({ userId: req.user.id });
      if (!teacher || request.recipientRole !== "teacher" || request.recipientTeacherId?.toString() !== teacher._id.toString()) {
        return res.status(403).json({ success: false, message: "You can only respond to requests sent to you." });
      }
    }
    // admin: no further restriction

    if (status !== undefined) request.status = status;
    if (adminComment !== undefined) {
      request.adminComment = adminComment;
      request.respondedAt = new Date();
      request.respondedByRole = req.user.role;
      // A reply with no explicit status change nudges a still-Pending
      // request forward so it doesn't look untouched in list views.
      if (status === undefined && request.status === "Pending") request.status = "Replied";
    }

    await request.save();

    res.json({
      success: true,
      message: "Request updated successfully",
      data: request,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  createRequest,
  getRequestsByTeacher,
  getTeacherInbox,
  getRequestsByStudent,
  getAllRequests,
  getRequestById,
  updateRequestStatus,
};
