const crypto = require("crypto");
const path = require("path");
const googleDriveService = require("../services/googleDriveService");
const { EXTENSION_BY_MIME, PHOTO_EXTENSIONS } = require("../middleware/profilePhotoUpload");

// The one place a profile photo is put into Google Drive and turned into the
// metadata block that goes on the record. Both the live upload routes and
// scripts/migrateProfilePhotosToDrive.js call this, so a migrated photo and a
// newly uploaded one are stored identically by construction.
//
// FOLDER LAYOUT — nested under the existing GOOGLE_DRIVE_FOLDER_ID root, as a
// sibling of the folders the app already created there:
//
//   <root>/
//     Study Materials/<teacherId>/...        (already existed, untouched)
//     Student Submissions/<studentId>/...    (already existed, untouched)
//     Profile Photos/
//       students/<studentProfileId>/
//       teachers/<teacherId>/
//
// ensureFolder() inside the Drive service is find-or-create, so re-running the
// migration reuses the same folders instead of making duplicates.

const PROFILE_PHOTOS_FOLDER = "Profile Photos";

/**
 * A generated, collision-proof filename. The user's original filename is
 * NEVER used as the identifier — it is untrusted, may collide, and may carry
 * characters that have meaning in a path. Only its extension is consulted,
 * and only after being checked against the allowlist.
 *
 * Shape: <role>-<recordId>-<epochMs>-<8 random hex>.<ext>
 */
function generatePhotoName({ role, recordId, mimeType, originalName }) {
  const fromMime = EXTENSION_BY_MIME[mimeType];
  const fromName = path.extname(originalName || "").toLowerCase();
  const ext = fromMime || (PHOTO_EXTENSIONS.includes(fromName) ? fromName : ".jpg");

  const unique = crypto.randomBytes(4).toString("hex");
  return {
    name: `${role}-${recordId}-${Date.now()}-${unique}${ext}`,
    ext,
  };
}

/**
 * Uploads one profile photo to Drive and returns the profileImageFile block.
 *
 * Verification is deliberate and explicit: after the upload, the returned file
 * id is read back with fileExists(). A write that reports success but leaves
 * nothing retrievable must not be recorded in MongoDB as a successful
 * migration — that is precisely how a photo would be "migrated" into nothing.
 *
 * @returns {{ profileImageFile, driveFileName, fileId }}
 * @throws  when the upload fails or the file cannot be verified afterwards.
 *          Callers leave the existing record untouched in that case.
 */
async function uploadProfilePhoto({
  buffer,
  originalName,
  mimeType,
  role,            // "student" | "teacher"
  recordId,        // StudentProfile._id or Teacher._id — also the folder name
  uploadedBy,      // User id of whoever performed the upload, when known
}) {
  if (!buffer || !buffer.length) {
    throw new Error("No photo data to upload.");
  }
  const which = role === "teacher" ? "teacher" : "student";

  const { name, ext } = generatePhotoName({ role: which, recordId, mimeType, originalName });

  const uploaded = await googleDriveService.uploadFile({
    buffer,
    originalName: name,
    extension: ext,
    mimeType: mimeType || "image/jpeg",
    folderSegments: [PROFILE_PHOTOS_FOLDER, `${which}s`, String(recordId)],
    // No recordId prefix: the id is already the folder name, and prefixing
    // would repeat it in every filename.
    recordId: null,
    appProperties: {
      kind: "profile-photo",
      role: which,
      recordId: String(recordId),
    },
  });

  // Verify before anything is written to MongoDB.
  const present = await googleDriveService.fileExists(uploaded.fileId);
  if (!present) {
    throw new Error(
      `Drive reported an upload (${uploaded.fileId}) that could not be read back.`
    );
  }

  const profileImageFile = {
    storageProvider: "drive",
    driveFileId: uploaded.fileId,
    fileName: uploaded.fileName,
    mimeType: uploaded.mimeType || mimeType || "image/jpeg",
    fileSize: uploaded.size || buffer.length,
    uploadedAt: new Date(),
  };
  if (uploadedBy) profileImageFile.uploadedBy = uploadedBy;

  return { profileImageFile, driveFileName: uploaded.fileName, fileId: uploaded.fileId };
}

module.exports = { uploadProfilePhoto, generatePhotoName, PROFILE_PHOTOS_FOLDER };
