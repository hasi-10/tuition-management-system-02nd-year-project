const MaterialRequest = require("../models/MaterialRequest");
const StudyMaterial = require("../models/StudyMaterial");
const StudentProfile = require("../models/StudentProfile");
const Teacher = require("../models/Teacher/teacher");
const User = require("../models/User");
const Notification = require("../models/Notification");
const Counter = require("../models/Counter");
const {
  studentWantsNotification,
  teacherWantsNotification,
  filterAdminsByPreference,
} = require("../utils/notificationPreferences");

// Issues the next delivery tracking number, mirroring the receipt-number
// scheme in PaymentController (Counter + OGR-<TYPE>-<yyyymmdd>-<seq>).
const nextTrackingNumber = async () => {
  const today = new Date();
  const datePart =
    today.getFullYear().toString() +
    String(today.getMonth() + 1).padStart(2, "0") +
    String(today.getDate()).padStart(2, "0");

  const counter = await Counter.findByIdAndUpdate(
    "deliveryTracking",
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );

  return `OGR-DLV-${datePart}-${String(counter.seq).padStart(6, "0")}`;
};

// Shared by approve/reject/status-update so a request's own lifecycle
// message is only worded in one place.
const STUDENT_MESSAGES = {
  Approved: (r) => `Your request for a printed copy of "${r.lessonTitle}" was approved.`,
  Rejected: (r) => `Your request for a printed copy of "${r.lessonTitle}" was rejected.${r.rejectionReason ? ` Reason: ${r.rejectionReason}` : ""}`,
  "In Transit": (r) => `Your printed copy of "${r.lessonTitle}" is on its way.`,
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

    // The teacher's own "Material requests" preference decides whether THEY
    // get this one. Admins are deliberately outside the check — admin
    // notification behaviour is unchanged, and a teacher opting out must
    // never stop the admins being told.
    const notifyTeacher =
      Boolean(teacher?.userId) &&
      (await teacherWantsNotification(teacher.userId, "materialRequests"));

    // Admins are filtered the same way, in one query for all of them: an
    // admin who opted out is simply absent from the list, which never affects
    // the teacher or any other admin.
    const adminRecipients = await filterAdminsByPreference(
      admins.map((a) => a._id),
      "materialRequests"
    );

    const recipients = [
      ...(notifyTeacher ? [{ recipientId: teacher.userId, recipientRole: "teacher" }] : []),
      ...adminRecipients.map((id) => ({ recipientId: id, recipientRole: "admin" })),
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
    const requests = await MaterialRequest.find().sort({ createdAt: -1 }).lean();

    // Two fields the Delivery Tracking table needs that aren't usable straight
    // off the record:
    //
    //   teacherName    — never stored on MaterialRequest, only teacherId, so
    //                    the table had nothing to show. Resolved here.
    //   deliveryAddress— copied from the student's profile when the request was
    //                    created. If the student had no address then (or added
    //                    one afterwards), the stored copy is blank, so the
    //                    CURRENT profile address is used as a fallback.
    //
    // Both are resolved with one query each for the whole list, not per record,
    // and are additive — every existing field is returned exactly as before.
    const teacherIds = [...new Set(requests.map((r) => String(r.teacherId)).filter(Boolean))];
    const studentIds = [...new Set(requests.map((r) => String(r.studentId)).filter(Boolean))];

    const [teachers, profiles] = await Promise.all([
      Teacher.find({ _id: { $in: teacherIds } }, { name: 1 }).lean(),
      // phone comes along for the delivery report's Contact Number column —
      // a courier needs a number to call, and MaterialRequest never stored one.
      StudentProfile.find(
        { userId: { $in: studentIds } },
        { userId: 1, address: 1, fullName: 1, phone: 1 }
      ).lean(),
    ]);

    const teacherById = new Map(teachers.map((t) => [String(t._id), t.name]));
    const profileByUser = new Map(profiles.map((p) => [String(p.userId), p]));

    const enriched = requests.map((r) => {
      const profile = profileByUser.get(String(r.studentId));
      return {
        ...r,
        teacherName: teacherById.get(String(r.teacherId)) || "",
        studentName: r.studentName || profile?.fullName || "",
        studentPhone: profile?.phone || "",
        // The address stored ON THE ORDER wins — it is the address as it was
        // when the student placed it. The profile is only a fallback for
        // older orders saved before an address could be entered at all.
        deliveryAddress: (r.deliveryAddress && r.deliveryAddress.trim())
          ? r.deliveryAddress
          : (profile?.address || ""),
      };
    });

    res.json({ success: true, data: enriched });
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
    request.approvedDate = new Date();

    // A tracking number is issued the moment the parcel enters the delivery
    // pipeline. Nothing generated one before: updateRequestStatus accepted a
    // trackingNumber in its body, but no screen ever sent one, so the field
    // stayed "" forever and the column read empty.
    //
    // Uses the same Counter + OGR-<TYPE>-<date>-<seq> convention the payment
    // receipt numbers already use, so the format is consistent and unique.
    if (!request.trackingNumber) {
      request.trackingNumber = await nextTrackingNumber();
    }

    await request.save();

    // Suppressed only for a student who turned delivery updates off; the
    // approval itself still happens either way.
    if (await studentWantsNotification(request.studentId, "materialDeliveryNotifications")) {
      await Notification.create({
        studentId: request.studentId,
        recipientRole: "student",
        type: "PrintedMaterialApproved",
        title: "Printed Material Approved",
        message: STUDENT_MESSAGES.Approved(request),
        courseId: request.courseId,
        materialRequestId: request._id,
      });
    }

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

    if (await studentWantsNotification(request.studentId, "materialDeliveryNotifications")) {
      await Notification.create({
        studentId: request.studentId,
        recipientRole: "student",
        type: "PrintedMaterialRejected",
        title: "Printed Material Rejected",
        message: STUDENT_MESSAGES.Rejected(request),
        courseId: request.courseId,
        materialRequestId: request._id,
      });
    }

    res.json({ success: true, message: "Request rejected", data: request });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// UPDATE DELIVERY STATUS (admin) — PUT /api/material-requests/:id/status
// Body: { status, trackingNumber? } — status one of In Transit/Delivered.
// This is the same record continuing on as the delivery order — no separate
// Delivery collection to keep in sync.
//
// The delivery pipeline advances one step at a time and never skips or goes
// backwards. Approving/rejecting is handled by the separate approve/reject
// endpoints above, so this map only covers the post-approval stages:
//
//   Approved   -> In Transit   (admin hands the package to the courier)
//   In Transit -> Delivered    (courier confirms the student received it)
//
// Anything else — Approved -> Delivered, Pending -> In Transit, or any move
// out of a terminal Delivered/Rejected state — is rejected with a 400.
// =================================
const DELIVERY_STAGES = ["In Transit", "Delivered"];

const ALLOWED_TRANSITIONS = {
  Approved: ["In Transit"],
  "In Transit": ["Delivered"],
};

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

    const allowed = ALLOWED_TRANSITIONS[request.status] || [];
    if (!allowed.includes(status)) {
      const reason =
        request.status === "Pending"
          ? "This request must be approved before its delivery status can be updated."
          : `A request that is "${request.status}" cannot be changed to "${status}".`;
      return res.status(400).json({ success: false, message: reason });
    }

    request.status = status;
    if (trackingNumber !== undefined) request.trackingNumber = trackingNumber;
    // Each stage stamps its own date so the monthly report can show the full
    // timeline. deliveredDate behaves exactly as before.
    if (status === "In Transit") request.dispatchedDate = new Date();
    if (status === "Delivered") request.deliveredDate = new Date();
    await request.save();

    // The student is told when the package leaves and when it arrives. The
    // "In Transit" notification reuses the existing PrintedMaterialDispatched
    // type so the Notification model's own enum needs no change (and the
    // notifications already stored under that type stay valid).
    if (await studentWantsNotification(request.studentId, "materialDeliveryNotifications")) {
      await Notification.create({
        studentId: request.studentId,
        recipientRole: "student",
        type: status === "In Transit" ? "PrintedMaterialDispatched" : "PrintedMaterialDelivered",
        title: `Printed Material ${status === "In Transit" ? "On Its Way" : "Delivered"}`,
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

// =================================
// DELETE A REQUEST (admin) — DELETE /api/material-requests/:id
//
// Removes ONE MaterialRequest, addressed by its own _id, so no other record
// can be hit. Deliberately touches nothing else: payments, students, teachers
// and the study material itself are untouched, and past notifications are left
// as history — the same way this app already behaves when a request is removed
// (existing notifications simply reference a request that no longer exists).
//
// This is a removal tool only; it does not participate in the
// Requested -> Approved -> In Transit -> Delivered workflow.
// =================================
const deleteRequest = async (req, res) => {
  try {
    const request = await MaterialRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ success: false, message: "Request not found." });
    }

    await MaterialRequest.deleteOne({ _id: request._id });

    res.json({
      success: true,
      message: "Delivery record deleted successfully",
      data: { _id: request._id },
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  createRequest,
  deleteRequest,
  getRequestsForStudent,
  getRequestsForTeacher,
  getAllRequests,
  approveRequest,
  rejectRequest,
  updateRequestStatus,
};
