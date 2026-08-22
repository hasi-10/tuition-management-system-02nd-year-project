const express = require("express");
const router = express.Router();

const { requireAuth, requireRole } = require("../middleware/auth");
const { singleFileUpload } = require("../middleware/driveUpload");
const {
  createRequest,
  getRequestsByTeacher,
  getTeacherInbox,
  getRequestsByStudent,
  getAllRequests,
  getRequestById,
  updateRequestStatus,
} = require("../controllers/TeacherRequestController");

// Phase 4: attachments go to Google Drive, so the bytes are held in memory and
// handed to the Drive service — nothing new is written to backend/uploads/.
// A request attachment is typically a screenshot or a supporting document, so
// images, PDFs and Word documents are all accepted (the previous diskStorage
// applied no type filter at all; this is strictly narrower, and matches what
// the resolver can serve).
const uploadAttachment = singleFileUpload({
  field: "attachment",
  allow: ["image", "pdf", "doc"],
  maxSize: 10 * 1024 * 1024,
});

// Create a request — Teacher -> Admin (unchanged direction) or the new
// Student -> Admin / Student -> Teacher. Sender identity comes from the
// JWT inside the controller, never the form body.
router.post("/", requireAuth, requireRole("teacher", "student"), uploadAttachment, createRequest);

// Get all requests directed at Admin (existing Teacher->Admin + new
// Student->Admin) — admin only.
router.get("/", requireAuth, requireRole("admin"), getAllRequests);

// Teacher's own sent requests (Teacher -> Admin, unchanged) — :teacherId
// kept in the path for backward compatibility with the existing frontend
// call, but the controller resolves identity from the JWT, not this param.
router.get("/teacher/:teacherId", requireAuth, requireRole("teacher"), getRequestsByTeacher);

// Teacher's inbox — Student -> Teacher requests for their own classes only.
router.get("/inbox/teacher", requireAuth, requireRole("teacher"), getTeacherInbox);

// Student's own sent requests.
router.get("/student/my", requireAuth, requireRole("student"), getRequestsByStudent);

// Get one request — real ownership check inside the controller.
router.get("/:id", requireAuth, getRequestById);

// Update status + reply — admin (any) or the recipient teacher only.
router.put("/:id/status", requireAuth, requireRole("admin", "teacher"), updateRequestStatus);

module.exports = router;
