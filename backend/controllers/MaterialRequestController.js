const MaterialRequest = require("../models/MaterialRequest");
const StudyMaterial = require("../models/StudyMaterial");
const StudentProfile = require("../models/StudentProfile");
const Teacher = require("../models/Teacher/teacher");
const User = require("../models/User");
const Notification = require("../models/Notification");

// Shared by approve/reject/status-update so a request's own lifecycle
// message is only worded in one place.
const STUDENT_MESSAGES = {
  Approved: (r) => `Your request for a printed copy of "${r.lessonTitle}" was approved.`,
  Rejected: (r) => `Your request for a printed copy of "${r.lessonTitle}" was rejected.${r.rejectionReason ? ` Reason: ${r.rejectionReason}` : ""}`,
  Dispatched: (r) => `Your printed copy of "${r.lessonTitle}" has been dispatched.`,
  Delivered: (r) => `Your printed copy of "${r.lessonTitle}" has been delivered.`,
};

// =================================
// CREATE REQUEST (student) — POST /api/material-requests
// Body: { studyMaterialId, studentId }
// requireActiveCourseAccess already gated this (resolver looks the
// material up to find its courseId) — this only has to validate that a
// printed version actually exists for it and that the student hasn't
// already got a live request in for the same material.
// =================================
const createRequest = async (req, res) => {
  try {
    const { studyMaterialId, studentId } = req.body;

    if (!studyMaterialId || !studentId) {
      return res.status(400).json({ success: false, message: "studyMaterialId and studentId are required." });
    }

    const material = await StudyMaterial.findById(studyMaterialId);
    if (!material) {
      return res.status(404).json({ success: false, message: "Study material not found." });
    }

    if (!material.hasPrintedVersion) {
      return res.status(400).json({ success: false, message: "A printed copy is not available for this material." });
    }

    const existing = await MaterialRequest.findOne({
      studyMaterialId,
      studentId,
      status: { $ne: "Rejected" },
    });
    if (existing) {
      return res.status(400).json({ success: false, message: "You already have a request for this material." });
    }

    const profile = await StudentProfile.findOne({ userId: studentId });

    const request = await MaterialRequest.create({
      studyMaterialId,
      studentId,
      courseId: material.courseId,
      teacherId: material.teacherId,
      lessonTitle: material.lessonTitle,
      subject: material.subject,
      grade: material.grade,
      classType: material.classType,
      studentName: profile?.fullName || "",
      deliveryAddress: profile?.address || "",
    });

    // Notify the teacher and every admin — "New Printed Material Request".
    const teacher = await Teacher.findById(material.teacherId);
    const admins = await User.find({ role: "admin" });
    const notifyMessage = `${profile?.fullName || "A student"} requested a printed copy of "${material.lessonTitle}".`;

    const recipients = [
      ...(teacher?.userId ? [{ recipientId: teacher.userId, recipientRole: "teacher" }] : []),
      ...admins.map((a) => ({ recipientId: a._id, recipientRole: "admin" })),
    ];

    if (recipients.length) {
      await Notification.insertMany(
        recipients.map((r) => ({
          ...r,
          type: "PrintedMaterialRequested",
          title: "New Printed Material Request",
          message: notifyMessage,
          courseId: material.courseId,
          materialId: material._id,
          materialRequestId: request._id,
        }))
      );
    }

    res.status(201).json({ success: true, message: "Printed copy requested successfully", data: request });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET REQUESTS FOR A STUDENT — GET /api/material-requests/student/:studentId
// =================================
const getRequestsForStudent = async (req, res) => {
  try {
    const requests = await MaterialRequest.find({ studentId: req.params.studentId }).sort({ createdAt: -1 });
    res.json({ success: true, data: requests });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET REQUESTS FOR A TEACHER — GET /api/material-requests/teacher/:teacherId
// =================================
const getRequestsForTeacher = async (req, res) => {
  try {
    const requests = await MaterialRequest.find({ teacherId: req.params.teacherId }).sort({ createdAt: -1 });
    res.json({ success: true, data: requests });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET ALL REQUESTS (admin) — GET /api/material-requests
// =================================
const getAllRequests = async (req, res) => {
  try {
    const requests = await MaterialRequest.find().sort({ createdAt: -1 });
    res.json({ success: true, data: requests });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// APPROVE REQUEST (teacher/admin) — PUT /api/material-requests/:id/approve
// Body: { reviewedBy }  ("teacher" | "admin")
// =================================
const approveRequest = async (req, res) => {
  try {
    const request = await MaterialRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ success: false, message: "Request not found." });
    }
    if (request.status !== "Pending") {
      return res.status(400).json({ success: false, message: `Request is already ${request.status} and cannot be approved again.` });
    }

    request.status = "Approved";
    request.reviewedBy = req.body.reviewedBy || "";
    await request.save();

    await Notification.create({
      studentId: request.studentId,
      recipientRole: "student",
      type: "PrintedMaterialApproved",
      title: "Printed Material Approved",
      message: STUDENT_MESSAGES.Approved(request),
      courseId: request.courseId,
      materialRequestId: request._id,
    });

    res.json({ success: true, message: "Request approved successfully", data: request });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// REJECT REQUEST (teacher/admin) — PUT /api/material-requests/:id/reject
// Body: { reviewedBy, rejectionReason }
// =================================
const rejectRequest = async (req, res) => {
  try {
    const request = await MaterialRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ success: false, message: "Request not found." });
    }
    if (request.status !== "Pending") {
      return res.status(400).json({ success: false, message: `Request is already ${request.status} and cannot be rejected.` });
    }

    request.status = "Rejected";
    request.reviewedBy = req.body.reviewedBy || "";
    request.rejectionReason = req.body.rejectionReason || "";
    await request.save();

    await Notification.create({
      studentId: request.studentId,
      recipientRole: "student",
      type: "PrintedMaterialRejected",
      title: "Printed Material Rejected",
      message: STUDENT_MESSAGES.Rejected(request),
      courseId: request.courseId,
      materialRequestId: request._id,
    });

    res.json({ success: true, message: "Request rejected", data: request });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// UPDATE DELIVERY STATUS (admin) — PUT /api/material-requests/:id/status
// Body: { status, trackingNumber? } — status one of Preparing/Dispatched/
// In Transit/Delivered. This is the same record continuing on as the
// delivery order — no separate Delivery collection to keep in sync.
// =================================
const DELIVERY_STAGES = ["Preparing", "Dispatched", "In Transit", "Delivered"];

const updateRequestStatus = async (req, res) => {
  try {
    const { status, trackingNumber } = req.body;

    if (!DELIVERY_STAGES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `status must be one of: ${DELIVERY_STAGES.join(", ")}`,
      });
    }

    const request = await MaterialRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ success: false, message: "Request not found." });
    }
    if (request.status !== "Approved" && !DELIVERY_STAGES.includes(request.status)) {
      return res.status(400).json({ success: false, message: "Request must be approved before its delivery status can be updated." });
    }

    request.status = status;
    if (trackingNumber !== undefined) request.trackingNumber = trackingNumber;
    if (status === "Delivered") request.deliveredDate = new Date();
    await request.save();

    if (status === "Dispatched" || status === "Delivered") {
      await Notification.create({
        studentId: request.studentId,
        recipientRole: "student",
        type: status === "Dispatched" ? "PrintedMaterialDispatched" : "PrintedMaterialDelivered",
        title: `Printed Material ${status}`,
        message: STUDENT_MESSAGES[status](request),
        courseId: request.courseId,
        materialRequestId: request._id,
      });
    }

    res.json({ success: true, message: "Delivery status updated", data: request });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  createRequest,
  getRequestsForStudent,
  getRequestsForTeacher,
  getAllRequests,
  approveRequest,
  rejectRequest,
  updateRequestStatus,
};
