const express = require("express");

const { handlePhotoUpload } = require("../middleware/profilePhotoUpload");
const { uploadProfilePhoto } = require("../utils/profilePhotoStorage");
const { requireAuth } = require("../middleware/auth");
const StudentProfile = require("../models/StudentProfile");
const User = require("../models/User");

const router = express.Router();

const {
  saveProfile,
  getProfile,
  updateNotificationPreferences,
} = require("../controllers/StudentProfileController");


// Notification preferences. Declared BEFORE "/:email" so it isn't captured
// by that param route.
router.put("/notifications", updateNotificationPreferences);

// Get profile by email
router.get("/:email", getProfile);

// Create or update profile
router.post("/", saveProfile);

// Profile photo upload — now stores to Google Drive (Phase 1).
//
// WHAT CHANGED
// The photo is held in memory, validated, uploaded to Drive, and the Drive
// metadata is written onto the student's own profile here. Previously multer
// wrote it to backend/uploads/ and this route only returned a filename — the
// record was updated by a *separate* POST /api/profile that the caller had to
// remember to make, which is why a photo uploaded on its own used to vanish.
//
// WHY THE RECORD IS UPDATED HERE
// The Drive metadata (file id, mime type, size) is only known at this moment.
// Returning it for the client to send back in a second request would mean
// trusting the client with which Drive file belongs to which profile.
//
// AUTHORIZATION — this route previously had NO auth at all, but it also could
// not modify any record. Now that it writes to a profile, it must know whose:
// requireAuth identifies the student, and the profile is looked up from the
// token, never from a client-supplied id. A student can therefore only ever
// replace their own photo.
//
// BACKWARD COMPATIBILITY: the response still has the { success, image } shape,
// and `profileImage` is still written, so every existing reader is unaffected.
router.post(
  "/upload",
  requireAuth,
  handlePhotoUpload("profileImage"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, message: "No file uploaded" });
      }

      // Matched on userId OR the profile's own _id, then on the account's
      // email as a last resort: a number of existing StudentProfile documents
      // predate the userId field entirely, and keying on it alone would leave
      // those students unable to upload a photo at all.
      let profile = await StudentProfile.findOne({
        $or: [{ userId: req.user.id }, { _id: req.user.id }],
      });

      if (!profile) {
        const account = await User.findById(req.user.id).select({ email: 1 }).lean();
        if (account?.email) profile = await StudentProfile.findOne({ email: account.email });
      }

      if (!profile) {
        return res.status(404).json({
          success: false,
          message: "No student profile found for this account. Save your profile first.",
        });
      }

      const { profileImageFile, driveFileName } = await uploadProfilePhoto({
        buffer: req.file.buffer,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        role: "student",
        recordId: profile._id,
        uploadedBy: req.user.id,
      });

      // updateOne, not profile.save(): save() revalidates the WHOLE document,
      // and a number of existing StudentProfile records predate the required
      // `userId` field — uploading a photo would fail with a validation error
      // about a field this request never touches. A targeted update writes the
      // two fields that actually changed and leaves the rest of the legacy
      // document exactly as it is.
      //
      // Both fields are written: the metadata block is what the resolver reads,
      // and profileImage is kept populated for every legacy reader.
      await StudentProfile.updateOne(
        { _id: profile._id },
        { $set: { profileImageFile, profileImage: driveFileName } }
      );

      return res.json({
        success: true,
        image: driveFileName,
        storageProvider: "drive",
      });
    } catch (error) {
      console.log("[profile/upload]", error.message);
      return res.status(502).json({
        success: false,
        message: "Unable to upload the photo to Google Drive. Please try again.",
      });
    }
  }
);

module.exports = router;