const express = require("express");
const router = express.Router();

const User = require("../models/User");
const { requireAuth, requireRole } = require("../middleware/auth");
const { ADMIN_PREFERENCE_KEYS } = require("../utils/notificationPreferences");

// =========================
// ADMIN NOTIFICATION PREFERENCES
//
// The admin is identified from the verified JWT (req.user.id) — never from
// an id in the body or the URL, so one admin cannot read or overwrite
// another's settings. requireAuth rejects unauthenticated callers with 401
// and requireRole("admin") rejects non-admins with 403, matching how every
// other admin-only route in this project is guarded.
// =========================

// Missing values read as enabled, matching the enforcement helper, so an
// admin whose document predates this field sees every switch ON.
const withDefaults = (prefs) => {
  const out = {};
  ADMIN_PREFERENCE_KEYS.forEach((key) => {
    out[key] = (prefs || {})[key] !== false;
  });
  return out;
};

// The "Reset settings" button restores these. Everything on, which is also
// the schema default and the legacy-admin behaviour.
const DEFAULT_PREFERENCES = () => {
  const out = {};
  ADMIN_PREFERENCE_KEYS.forEach((key) => { out[key] = true; });
  return out;
};

router.get("/notifications", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const admin = await User.findOne(
      { _id: req.user.id, role: "admin" },
      { notificationPreferences: 1 }
    ).lean();

    if (!admin) {
      return res.status(404).json({ success: false, message: "Admin account not found." });
    }

    res.json({ success: true, data: withDefaults(admin.notificationPreferences) });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: "Could not load your notification settings." });
  }
});

router.put("/notifications", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const { preferences } = req.body;

    // Whitelisted: an unexpected key in the body can never write a stray
    // field onto the User document. Anything absent keeps its current value.
    const $set = {};
    ADMIN_PREFERENCE_KEYS.forEach((key) => {
      if (preferences && preferences[key] !== undefined) {
        $set[`notificationPreferences.${key}`] = Boolean(preferences[key]);
      }
    });

    // A targeted $set rather than doc.save(), consistent with the student and
    // teacher endpoints: it touches only the preference paths and cannot fail
    // because of an unrelated legacy field elsewhere on the document.
    const admin = await User.findOneAndUpdate(
      { _id: req.user.id, role: "admin" },
      { $set },
      { returnDocument: "after", projection: { notificationPreferences: 1 } }
    ).lean();

    if (!admin) {
      return res.status(404).json({ success: false, message: "Admin account not found." });
    }

    res.json({
      success: true,
      message: "Notification settings saved successfully.",
      data: withDefaults(admin.notificationPreferences),
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: "Could not save your notification settings. Please try again." });
  }
});

// Restores the documented defaults. Deliberately writes ONLY the notification
// preference paths — no other admin field is touched.
router.post("/notifications/reset", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const defaults = DEFAULT_PREFERENCES();
    const $set = {};
    Object.entries(defaults).forEach(([key, value]) => {
      $set[`notificationPreferences.${key}`] = value;
    });

    const admin = await User.findOneAndUpdate(
      { _id: req.user.id, role: "admin" },
      { $set },
      { returnDocument: "after", projection: { notificationPreferences: 1 } }
    ).lean();

    if (!admin) {
      return res.status(404).json({ success: false, message: "Admin account not found." });
    }

    res.json({
      success: true,
      message: "Notification settings reset to defaults.",
      data: withDefaults(admin.notificationPreferences),
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: "Could not reset your notification settings." });
  }
});

module.exports = router;
