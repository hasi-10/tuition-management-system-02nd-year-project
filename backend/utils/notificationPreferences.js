const StudentProfile = require("../models/StudentProfile");
const Teacher = require("../models/Teacher/teacher");

// Student notification preferences, enforced at the point a notification (or
// student email) is created. Reads StudentProfile.notificationPreferences —
// the same subdocument the Settings page writes.
//
// Two rules hold everywhere in this file:
//
//   1. MISSING MEANS ENABLED. A student whose profile predates a preference
//      field — or who has no StudentProfile row at all — keeps receiving
//      everything, exactly as before. Only an explicit `false` suppresses.
//
//   2. FILTERING IS PER STUDENT, NEVER GLOBAL. One student opting out must
//      never stop the notification reaching everyone else.

// The only keys that are actually enforced. Preferences with no corresponding
// notification event in the backend are deliberately absent.
const PREFERENCE_KEYS = [
  "emailNotifications",
  "classReminders",
  "studyMaterialNotifications",
  "materialDeliveryNotifications",
  "systemAnnouncements",
];

/**
 * Finds the StudentProfile rows for a set of student User ids, matching on
 * `userId` OR on the account's email address.
 *
 * WHY THE EMAIL FALLBACK EXISTS
 * A notification is addressed by User id, and these preferences live on
 * StudentProfile — which links back with `userId`. But a number of existing
 * StudentProfile documents predate that field and have no userId at all. For
 * those students a userId-only lookup matched NOTHING, so they were never
 * found in the opted-out set and kept receiving every notification and email
 * no matter what they turned off in Settings. The settings saved (the save
 * path keys on email), they just could never be enforced.
 *
 * The Settings page writes by email and the profile always carries one, so
 * resolving each User id to its email and matching on either field closes
 * that gap without depending on the data being repaired first.
 *
 * @returns Array<{ prefs, id }> where `id` is the User id the caller passed.
 */
async function findProfilesForUserIds(ids, extraMatch, projection) {
  const User = require("../models/User");

  // One query for the whole list, same as everything else here.
  const users = await User.find({ _id: { $in: ids } }, { email: 1 }).lean();

  const emailToId = new Map();
  users.forEach((u) => {
    if (u.email) emailToId.set(String(u.email).trim().toLowerCase(), String(u._id));
  });
  const emails = users.map((u) => u.email).filter(Boolean);

  const orClauses = [{ userId: { $in: ids } }];
  if (emails.length) orClauses.push({ email: { $in: emails } });

  const docs = await StudentProfile.find(
    { $and: [{ $or: orClauses }, extraMatch] },
    { userId: 1, email: 1, ...projection }
  ).lean();

  return docs
    .map((d) => ({
      prefs: d.notificationPreferences || {},
      // Prefer the profile's own userId; fall back to whichever account owns
      // that email, so the result maps back to the id the caller passed in.
      id: d.userId ? String(d.userId) : emailToId.get(String(d.email || "").trim().toLowerCase()),
    }))
    .filter((x) => x.id);
}

/**
 * Filters a list of student User ids down to those who still want this kind
 * of notification.
 *
 * Uses ONE query for the whole recipient list rather than one per student,
 * so notifying a 200-student course stays a single round trip.
 *
 * @param {Array} studentIds  User ids (ObjectId or string)
 * @param {string} preferenceKey  e.g. "studyMaterialNotifications"
 * @returns {Promise<Array<string>>} the ids that should receive it
 */
async function filterStudentsByPreference(studentIds, preferenceKey) {
  const ids = (studentIds || []).filter(Boolean).map((id) => String(id));
  if (ids.length === 0) return [];

  // An unknown key would silently suppress everything — fail loud instead.
  if (!PREFERENCE_KEYS.includes(preferenceKey)) {
    console.log(`[notificationPreferences] Unknown preference "${preferenceKey}" — allowing all recipients.`);
    return ids;
  }

  // Only profiles that have explicitly opted OUT are fetched. Everyone else —
  // including students with no profile row, and legacy rows missing the field
  // — is left enabled by construction.
  const optedOut = await findProfilesForUserIds(
    ids,
    { [`notificationPreferences.${preferenceKey}`]: false },
    { [`notificationPreferences.${preferenceKey}`]: 1 }
  );

  const blocked = new Set(optedOut.map((p) => p.id));
  return ids.filter((id) => !blocked.has(id));
}

/**
 * Single-student convenience wrapper. Same rules: missing means enabled.
 */
async function studentWantsNotification(studentId, preferenceKey) {
  if (!studentId) return false;
  const allowed = await filterStudentsByPreference([studentId], preferenceKey);
  return allowed.length > 0;
}

/**
 * For the class-event notifiers, which create an in-app notification AND send
 * an email to the same list of students in one pass.
 *
 * Resolves both decisions for the whole recipient list in ONE query and hands
 * back two predicates:
 *
 *   wantsNotification(id) — the event's own preference is not false
 *   wantsEmail(id)        — the event's own preference is not false AND
 *                           emailNotifications is not false
 *
 * `emailNotifications` therefore only ever suppresses the EMAIL. A student who
 * turns email off still gets the in-app notification, as long as the
 * preference for that event itself is on.
 *
 * @param {Array} studentIds  User ids (ObjectId or string)
 * @param {string} preferenceKey  the event's own preference
 */
async function resolveNotificationTargets(studentIds, preferenceKey) {
  const ids = (studentIds || []).filter(Boolean).map((id) => String(id));

  const noInApp = new Set();
  const noEmail = new Set();

  if (ids.length && PREFERENCE_KEYS.includes(preferenceKey)) {
    // Again, only the profiles that opted out of something are fetched.
    const optedOut = await findProfilesForUserIds(
      ids,
      {
        $or: [
          { [`notificationPreferences.${preferenceKey}`]: false },
          { "notificationPreferences.emailNotifications": false },
        ],
      },
      {
        [`notificationPreferences.${preferenceKey}`]: 1,
        "notificationPreferences.emailNotifications": 1,
      }
    );

    optedOut.forEach((p) => {
      const prefs = p.prefs;
      const uid = p.id;
      if (prefs[preferenceKey] === false) {
        // The event is off entirely — no notification and no email about it.
        noInApp.add(uid);
        noEmail.add(uid);
      }
      if (prefs.emailNotifications === false) noEmail.add(uid);
    });
  } else if (ids.length) {
    console.log(`[notificationPreferences] Unknown preference "${preferenceKey}" — allowing all recipients.`);
  }

  return {
    wantsNotification: (id) => !noInApp.has(String(id)),
    wantsEmail: (id) => !noEmail.has(String(id)),
  };
}

// ===================================================================
// TEACHERS
//
// Same two rules as above — missing means enabled, filtering is per
// teacher. The only differences are which collection the preferences live
// on and which field identifies the recipient:
//
//   students — StudentProfile, matched on `userId`
//   teachers — Teacher,        matched on `userId`
//
// A teacher notification is addressed by `recipientId`, which holds the
// teacher's User id (see models/Notification.js) — so the ids passed in
// here are User ids in both cases.
//
// These are deliberately separate functions rather than a mode flag on the
// student ones: nothing a teacher does can change how a student query is
// built, so student behaviour cannot regress.
// ===================================================================

// Only keys that an actual teacher notification event honours.
const TEACHER_PREFERENCE_KEYS = [
  "emailNotifications",
  "classReminders",
  "classChanges",
  "materialRequests",
];

/**
 * Teacher equivalent of filterStudentsByPreference. ONE query for the whole
 * recipient list.
 *
 * @param {Array} userIds  teacher User ids (ObjectId or string)
 * @param {string} preferenceKey  e.g. "materialRequests"
 * @returns {Promise<Array<string>>} the ids that should receive it
 */
async function filterTeachersByPreference(userIds, preferenceKey) {
  const ids = (userIds || []).filter(Boolean).map((id) => String(id));
  if (ids.length === 0) return [];

  if (!TEACHER_PREFERENCE_KEYS.includes(preferenceKey)) {
    console.log(`[notificationPreferences] Unknown teacher preference "${preferenceKey}" — allowing all recipients.`);
    return ids;
  }

  const optedOut = await Teacher.find(
    {
      userId: { $in: ids },
      [`notificationPreferences.${preferenceKey}`]: false,
    },
    { userId: 1 }
  ).lean();

  const blocked = new Set(optedOut.map((t) => String(t.userId)));
  return ids.filter((id) => !blocked.has(id));
}

/**
 * Single-teacher convenience wrapper. Missing means enabled.
 */
async function teacherWantsNotification(userId, preferenceKey) {
  if (!userId) return false;
  const allowed = await filterTeachersByPreference([userId], preferenceKey);
  return allowed.length > 0;
}

/**
 * Teacher equivalent of resolveNotificationTargets — for any future site
 * that creates a teacher notification AND emails the same teacher.
 * `emailNotifications` suppresses only the email.
 */
async function resolveTeacherNotificationTargets(userIds, preferenceKey) {
  const ids = (userIds || []).filter(Boolean).map((id) => String(id));

  const noInApp = new Set();
  const noEmail = new Set();

  if (ids.length && TEACHER_PREFERENCE_KEYS.includes(preferenceKey)) {
    const optedOut = await Teacher.find(
      {
        userId: { $in: ids },
        $or: [
          { [`notificationPreferences.${preferenceKey}`]: false },
          { "notificationPreferences.emailNotifications": false },
        ],
      },
      {
        userId: 1,
        [`notificationPreferences.${preferenceKey}`]: 1,
        "notificationPreferences.emailNotifications": 1,
      }
    ).lean();

    optedOut.forEach((t) => {
      const prefs = t.notificationPreferences || {};
      const uid = String(t.userId);
      if (prefs[preferenceKey] === false) {
        noInApp.add(uid);
        noEmail.add(uid);
      }
      if (prefs.emailNotifications === false) noEmail.add(uid);
    });
  } else if (ids.length) {
    console.log(`[notificationPreferences] Unknown teacher preference "${preferenceKey}" — allowing all recipients.`);
  }

  return {
    wantsNotification: (id) => !noInApp.has(String(id)),
    wantsEmail: (id) => !noEmail.has(String(id)),
  };
}

// ===================================================================
// ADMINS
//
// Same two rules again — missing means enabled, filtering is per admin.
// Admins have no profile collection of their own, so their preferences live
// on the User document itself and are matched on _id (which is what a
// notification's recipientId holds for an admin).
// ===================================================================

// Only keys backed by a real admin notification event.
const ADMIN_PREFERENCE_KEYS = ["materialRequests"];

/**
 * Filters a list of admin User ids down to those who still want this kind of
 * notification. ONE query for the whole list.
 *
 * @param {Array} userIds  admin User ids (ObjectId or string)
 * @param {string} preferenceKey  e.g. "materialRequests"
 * @returns {Promise<Array<string>>} the ids that should receive it
 */
async function filterAdminsByPreference(userIds, preferenceKey) {
  const ids = (userIds || []).filter(Boolean).map((id) => String(id));
  if (ids.length === 0) return [];

  if (!ADMIN_PREFERENCE_KEYS.includes(preferenceKey)) {
    console.log(`[notificationPreferences] Unknown admin preference "${preferenceKey}" — allowing all recipients.`);
    return ids;
  }

  // Required lazily: models/User.js and this file would otherwise be a
  // require cycle risk as more callers are added.
  const User = require("../models/User");

  const optedOut = await User.find(
    {
      _id: { $in: ids },
      role: "admin",
      [`notificationPreferences.${preferenceKey}`]: false,
    },
    { _id: 1 }
  ).lean();

  const blocked = new Set(optedOut.map((u) => String(u._id)));
  return ids.filter((id) => !blocked.has(id));
}

/**
 * Single-admin convenience wrapper. Missing means enabled.
 */
async function adminWantsNotification(userId, preferenceKey) {
  if (!userId) return false;
  const allowed = await filterAdminsByPreference([userId], preferenceKey);
  return allowed.length > 0;
}

module.exports = {
  PREFERENCE_KEYS,
  filterStudentsByPreference,
  studentWantsNotification,
  resolveNotificationTargets,
  TEACHER_PREFERENCE_KEYS,
  filterTeachersByPreference,
  teacherWantsNotification,
  resolveTeacherNotificationTargets,
  ADMIN_PREFERENCE_KEYS,
  filterAdminsByPreference,
  adminWantsNotification,
};
