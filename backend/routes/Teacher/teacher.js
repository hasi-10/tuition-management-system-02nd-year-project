const express = require("express");
const router = express.Router();

const Teacher = require("../../models/Teacher/teacher");
const Enrollment = require("../../models/Enrollment/enrollment");
const User = require("../../models/User");
const upload = require("../../middleware/upload");
const { requireAuth } = require("../../middleware/auth");
const { handlePhotoUpload } = require("../../middleware/profilePhotoUpload");
const { uploadProfilePhoto } = require("../../utils/profilePhotoStorage");
const { isALBatch, batchYearOf } = require("../../utils/classLevels");
const { syncCoursesForTeacher } = require("../../utils/courseSync");
const {
  getAuthUrl,
  getTokensFromCode,
  getGoogleAccountEmail,
  hasCalendarScope,
} = require("../../config/googleAuth");

// =========================
// GOOGLE CALENDAR CONNECT (real Meet links)
// =========================
router.get("/:teacherId/google/connect", (req, res) => {
  res.redirect(getAuthUrl(req.params.teacherId));
});

router.get("/google/callback", async (req, res) => {
  console.log("[Google OAuth] Step 1/5: callback reached", {
    hasCode: Boolean(req.query.code),
    state: req.query.state,
  });

  try {
    const { code, state: teacherId } = req.query;

    if (!code) {
      throw new Error("No authorization code in callback query params — Google did not send one.");
    }
    if (!teacherId) {
      throw new Error("No teacherId in the OAuth state param — cannot know which teacher to update.");
    }

    const { accessToken, refreshToken, expiryDate, scope } = await getTokensFromCode(code);
    console.log("[Google OAuth] Step 2/5: tokens received", {
      hasAccessToken: Boolean(accessToken),
      hasRefreshToken: Boolean(refreshToken),
      grantedCalendarScope: hasCalendarScope(scope),
      expiryDate,
    });

    // Google fixes a token's scopes at consent time — it never widens them
    // later. A token granted without Calendar permission looks perfectly
    // valid here but fails at class-creation time with "Request had
    // insufficient authentication scopes". Refusing it now means the teacher
    // is told immediately, while they are still in the connect flow, instead
    // of discovering it when a class silently fails to get a Meet link.
    if (!hasCalendarScope(scope)) {
      console.log("[Google OAuth] FAILED: Calendar permission was not granted.");
      return res.redirect(
        "http://localhost:3000/teacher-my-profile?googleConnected=false&reason=calendar-permission-required"
      );
    }

    if (!refreshToken) {
      // Google only issues a refresh token on the first consent (or when
      // prompt=consent forces re-consent, which getAuthUrl already sets) —
      // if it's still missing here, the connection can't be persisted
      // usefully, since there'd be nothing to mint future access tokens
      // from.
      console.log(
        "[Google OAuth] WARNING: no refresh_token returned by Google. " +
        "This happens if the app wasn't forced to re-prompt for consent. " +
        "Revoke the app's access at https://myaccount.google.com/permissions and reconnect."
      );
    }

    const email = await getGoogleAccountEmail({ accessToken, refreshToken, expiryDate });
    console.log("[Google OAuth] Step 3/5: Google profile fetched", { email });

    const teacher = await Teacher.findById(teacherId);
    console.log("[Google OAuth] Step 4/5: teacher lookup", {
      teacherId,
      found: Boolean(teacher),
    });

    if (!teacher) {
      throw new Error(`No Teacher document found for id "${teacherId}" (from OAuth state param).`);
    }

    teacher.googleConnected = true;
    teacher.googleEmail = email;
    teacher.googleAccessToken = accessToken;
    if (refreshToken) teacher.googleRefreshToken = refreshToken;
    // Nested mirror — this is what the scheduling logic actually reads.
    teacher.googleCalendar = {
      connected: true,
      refreshToken: refreshToken || teacher.googleRefreshToken || "",
      email,
    };

    await teacher.save();
    console.log("[Google OAuth] Step 5/5: teacher updated successfully", { teacherId, email });

    res.redirect("http://localhost:3000/teacher-my-profile?googleConnected=true");
  } catch (err) {
    console.log("[Google OAuth] FAILED:", err.message);
    console.log("[Google OAuth] Full error:", err);
    if (err.response?.data) {
      console.log("[Google OAuth] Google API error response:", err.response.data);
    }
    res.redirect("http://localhost:3000/teacher-my-profile?googleConnected=false");
  }
});

router.post("/:teacherId/google/disconnect", async (req, res) => {
  try {
    await Teacher.findByIdAndUpdate(req.params.teacherId, {
      googleConnected: false,
      googleEmail: "",
      googleAccessToken: "",
      googleRefreshToken: "",
      googleCalendar: { connected: false, refreshToken: "", email: "" },
    });
    res.json({ success: true });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// =========================
// UPLOAD PROFILE IMAGE
// =========================
// Stores to Google Drive (Phase 1). Mirrors the student route in
// routes/StudentProfile.js — same middleware, same helper, same metadata — so
// the two roles can never drift apart.
//
// AUTHORIZATION: previously unauthenticated, but it also could not modify any
// record. Now that it writes to a Teacher document it must know whose, and who
// is allowed to. An admin may upload for any teacher (the Admin > Edit Teacher
// modal does exactly this); a teacher may only replace their own photo. That
// matches who can already edit a teacher's details in the UI today — no new
// access is granted, and none is removed.
router.post(
  "/upload",
  requireAuth,
  handlePhotoUpload("profileImage"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, message: "No file uploaded" });
      }

      const requestedId = req.body.teacherId || req.query.teacherId || null;

      // A teacher's own record is found from the token, so the common case
      // needs no id from the client at all.
      let teacher = null;
      if (req.user.role === "teacher") {
        teacher = await Teacher.findOne({ userId: req.user.id });
        if (teacher && requestedId && String(teacher._id) !== String(requestedId)) {
          return res.status(403).json({
            success: false,
            message: "You can only change your own profile photo.",
          });
        }
      } else if (req.user.role === "admin") {
        if (!requestedId) {
          return res.status(400).json({
            success: false,
            message: "teacherId is required when an admin uploads a photo.",
          });
        }
        teacher = await Teacher.findById(requestedId);
      } else {
        return res.status(403).json({
          success: false,
          message: "You do not have access to this resource.",
        });
      }

      if (!teacher) {
        return res.status(404).json({ success: false, message: "No such teacher." });
      }

      const { profileImageFile, driveFileName } = await uploadProfilePhoto({
        buffer: req.file.buffer,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        role: "teacher",
        recordId: teacher._id,
        uploadedBy: req.user.id,
      });

      // updateOne rather than teacher.save(), for the same reason as the
      // student route: save() revalidates the whole document, so an older
      // record missing an unrelated required field would reject a photo upload.
      await Teacher.updateOne(
        { _id: teacher._id },
        { $set: { profileImageFile, profileImage: driveFileName } }
      );

      return res.json({ success: true, image: driveFileName, storageProvider: "drive" });
    } catch (err) {
      console.log("[teachers/upload]", err.message);
      return res.status(502).json({
        success: false,
        message: "Unable to upload the photo to Google Drive. Please try again.",
      });
    }
  }
);

// =========================
// NOTIFICATION PREFERENCES
//
// Registered ABOVE the "/:id" routes further down — Express matches in
// declaration order, so "/notifications" would otherwise be captured as an
// :id and hit the get-one-teacher handler instead.
//
// Both routes identify the teacher from the JWT (req.user.id), never from a
// value in the URL or body, so one teacher can't read or overwrite
// another's settings. That is also why these survive logout/login
// unchanged: the preferences live on the Teacher document, and a fresh
// token for the same user resolves to the same document.
// =========================

// Kept in step with the model — an unexpected key in the request body can
// never write a stray field onto the teacher document.
const { TEACHER_PREFERENCE_KEYS } = require("../../utils/notificationPreferences");

// Missing values read as enabled, matching the enforcement helper, so a
// legacy teacher sees every switch ON rather than a blank page.
const withDefaults = (prefs) => {
  const out = {};
  TEACHER_PREFERENCE_KEYS.forEach((key) => {
    out[key] = (prefs || {})[key] !== false;
  });
  return out;
};

router.get("/notifications", requireAuth, async (req, res) => {
  try {
    const teacher = await Teacher.findOne({ userId: req.user.id }, { notificationPreferences: 1 }).lean();
    if (!teacher) {
      return res.status(404).json({ success: false, message: "Teacher profile not found." });
    }
    res.json({ success: true, data: withDefaults(teacher.notificationPreferences) });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: "Could not load your notification settings." });
  }
});

router.put("/notifications", requireAuth, async (req, res) => {
  try {
    const { preferences } = req.body;

    const $set = {};
    TEACHER_PREFERENCE_KEYS.forEach((key) => {
      if (preferences && preferences[key] !== undefined) {
        $set[`notificationPreferences.${key}`] = Boolean(preferences[key]);
      }
    });

    // A targeted $set rather than doc.save(), for the same reason as the
    // student endpoint: save() revalidates the whole document, and this must
    // not fail because of an unrelated legacy field. Every other field on the
    // teacher is left untouched.
    const teacher = await Teacher.findOneAndUpdate(
      { userId: req.user.id },
      { $set },
      { returnDocument: "after", projection: { notificationPreferences: 1 } }
    ).lean();

    if (!teacher) {
      return res.status(404).json({ success: false, message: "Teacher profile not found." });
    }

    res.json({
      success: true,
      message: "Notification settings saved successfully.",
      data: withDefaults(teacher.notificationPreferences),
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: "Could not save your notification settings. Please try again." });
  }
});

// =========================
// GET ALL TEACHERS
// =========================
router.get("/", async (req, res) => {
  try {
    const teachers = await Teacher.find();
    res.json(teachers);
  } catch (err) {
    res.status(500).json({
      message: err.message,
    });
  }
});

// =========================
// GET TEACHERS A STUDENT IS ACTUALLY ENROLLED WITH
// =========================
router.get("/enrolled/:studentId", async (req, res) => {
  try {
    const enrollments = await Enrollment.find({
      studentId: req.params.studentId,
    }).populate("courseId");

    const teacherIds = [
      ...new Set(
        enrollments
          .map((e) => e.courseId?.teacherId?.toString())
          .filter(Boolean)
      ),
    ];

    const teachers = await Teacher.find({ _id: { $in: teacherIds } });

    res.json(teachers);
  } catch (err) {
    res.status(500).json({
      message: err.message,
    });
  }
});

// =========================
// GET TEACHER BY EMAIL
// =========================
router.get("/email/:email", async (req, res) => {
  try {
    const teacher = await Teacher.findOne({
      email: req.params.email,
    });

    if (!teacher) {
      return res.status(404).json({
        message: "Teacher not found",
      });
    }

    res.json(teacher);
  } catch (err) {
    res.status(500).json({
      message: err.message,
    });
  }
});

// =========================
// GET TEACHER BY USER ID
// =========================
router.get("/user/:userId", async (req, res) => {
  try {
    const teacher = await Teacher.findOne({
      userId: req.params.userId,
    });

    if (!teacher) {
      return res.status(404).json({
        message: "Teacher not found",
      });
    }

    res.json(teacher);
  } catch (err) {
    res.status(500).json({
      message: err.message,
    });
  }
});

// =========================
// GET TEACHERS BY GRADE
// =========================
router.get("/grade/:grade", async (req, res) => {
  console.log("========== GRADE API ==========");
  console.log("Requested Grade:", req.params.grade);

  try {
    const grade = req.params.grade;
    const classType = req.query.classType;

    // A/L batches live in Teacher.alBatches, not the O/L-only grades[] array
    const teachers = isALBatch(grade)
      ? await Teacher.find({ "alBatches.batchYear": batchYearOf(grade) })
      : await Teacher.find({ grades: grade });

    console.log("Teachers Found:", teachers.length);

    const result = [];

    for (const teacher of teachers) {
      console.log("Teacher:", teacher.name);
      console.log("Teacher Grades:", teacher.grades);
      console.log("Teacher Schedule:", teacher.schedule);

      const schedules = teacher.schedule.filter(
        (s) => s.grade === grade && (!classType || s.classType === classType)
      );

      result.push({
        teacherId: teacher.userId,
        teacherName: teacher.name,
        subject: teacher.subject,
        grade,
        classType: classType || null,
        schedules,
      });
    }

    res.json(result);
  } catch (err) {
    console.log(err);

    res.status(500).json({
      message: err.message,
    });
  }
});

// =========================
// GET ONE TEACHER
// =========================
router.get("/:id", async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.params.id);

    if (!teacher) {
      return res.status(404).json({
        message: "Teacher not found",
      });
    }

    res.json(teacher);
  } catch (err) {
    res.status(500).json({
      message: err.message,
    });
  }
});

// =========================
// UPDATE TEACHER
// =========================
router.put("/:id", async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.params.id);

    if (!teacher) {
      return res.status(404).json({
        message: "Teacher not found",
      });
    }

    if (req.body.name !== undefined) teacher.name = req.body.name;
    if (req.body.email !== undefined) teacher.email = req.body.email;
    if (req.body.phone !== undefined) teacher.phone = req.body.phone;
    if (req.body.subject !== undefined) teacher.subject = req.body.subject;
    if (req.body.bio !== undefined) teacher.bio = req.body.bio;
    if (req.body.grades !== undefined) teacher.grades = req.body.grades;
    if (req.body.alBatches !== undefined) teacher.alBatches = req.body.alBatches;
    if (req.body.schedule !== undefined) teacher.schedule = req.body.schedule;
    if (req.body.dob !== undefined) teacher.dob = req.body.dob;
    if (req.body.nic !== undefined) teacher.nic = req.body.nic;
    if (req.body.address !== undefined) teacher.address = req.body.address;
    if (req.body.profileImage !== undefined) {
      teacher.profileImage = req.body.profileImage;
    }

    await teacher.save();

    // Only reconcile Course records when the caller actually sent schedule
    // data — other callers (e.g. a teacher editing their own bio/photo)
    // don't know about this and must never wipe out existing courses.
    if (req.body.gradeSchedules !== undefined) {
      await syncCoursesForTeacher(teacher, req.body.gradeSchedules);
    }

    res.json(teacher);
  } catch (err) {
    console.log(err);

    res.status(500).json({
      message: err.message,
    });
  }
});

// =========================
// DELETE TEACHER
// =========================
router.delete("/:id", async (req, res) => {
  try {
    const teacher = await Teacher.findByIdAndDelete(req.params.id);

    if (!teacher) {
      return res.status(404).json({
        message: "Teacher not found",
      });
    }

    // Without this, the teacher's login (User doc) survives with no
    // profile behind it — they can still authenticate but every profile
    // lookup (My Details, Class Recordings, etc.) 404s, and login itself
    // throws when it tries to read the now-missing teacher._id.
    if (teacher.userId) {
      await User.findByIdAndDelete(teacher.userId);
    }

    res.json({
      success: true,
      message: "Teacher deleted successfully",
    });
  } catch (err) {
    console.log(err);

    res.status(500).json({
      message: err.message,
    });
  }
});

module.exports = router;