const express = require("express");
const router = express.Router();

const { createContact, getContacts, deleteContact } = require("../controllers/contactControllers");
const { requireAuth, requireRole } = require("../middleware/auth");

// Public — the Home page contact form posts here. Left unauthenticated
// because a visitor is not logged in.
router.post("/", createContact);

// Admin only — reads the received messages. Guarded because these contain
// visitors' names, emails, phone numbers and addresses, which nobody else
// should be able to enumerate.
//
// Still no reply/send route by design — the admin side only RECEIVES
// messages. Delete below is inbox housekeeping, not a way to contact anyone.
router.get("/", requireAuth, requireRole("admin"), getContacts);

// Admin only — removes a message that has been dealt with.
router.delete("/:id", requireAuth, requireRole("admin"), deleteContact);

module.exports = router;
