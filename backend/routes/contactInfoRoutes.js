const express = require("express");
const router = express.Router();

const { requireAuth, requireRole } = require("../middleware/auth");
const { getContactInfo, updateContactInfo } = require("../controllers/ContactInfoController");

// Public read — the Home page's Contact Us section fetches this with no
// login. It returns only details that are meant to be published anyway.
router.get("/", getContactInfo);

// Admin-only write. Nothing here lets a non-admin change what the public
// site displays, and no admin-only data is exposed by the public GET above.
router.put("/", requireAuth, requireRole("admin"), updateContactInfo);

module.exports = router;
