const crypto = require("crypto");
const path = require("path");
const googleDriveService = require("../services/googleDriveService");

// Shared "put this file on Drive and tell me what to store" helper, used by
// every migration phase from Phase 2 onward (payment slips, cover images,
// teacher-request attachments, written answers, study-material PDFs).
//
// It exists so those phases cannot drift apart: one naming rule, one folder
// rule, one verify-before-recording rule, one metadata shape.
//
// FOLDER RULE — centralized, NOT one folder per user/record:
//
//   O-Guru/ (the existing GOOGLE_DRIVE_FOLDER_ID root)
//     Payment Slips/
//     Study Materials/Covers/
//     Study Materials/PDFs/
//     Written Answers/
//     Teacher Requests/
//     Message Attachments/
//
// A folder per student/payment/submission would mean thousands of folders and
// an extra API round-trip per upload. The owning record is identified by the
// filename prefix and by appProperties instead, and — critically — the app
// never SEARCHES Drive to find a file: MongoDB stores the driveFileId and that
// id is what every read uses.

const FOLDERS = {
  paymentSlips: ["Payment Slips"],
  studyMaterialCovers: ["Study Materials", "Covers"],
  studyMaterialPdfs: ["Study Materials", "PDFs"],
  writtenAnswers: ["Written Answers"],
  teacherRequests: ["Teacher Requests"],
  // Requests are one collection with two senders, so a student's attachment
  // is filed separately from a teacher's.
  studentRequests: ["Student Requests"],
  messageAttachments: ["Message Attachments"],
};

// Extension is taken from the MIME type first (the browser's declared type),
// falling back to the original filename's extension when the type is unknown.
const EXTENSION_BY_MIME = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/avif": ".avif",
  "application/pdf": ".pdf",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
};

const SAFE_EXTENSION = /^\.[a-z0-9]{1,8}$/;

/**
 * Collision-safe filename: <ownerId>_<epochSeconds>_<6 hex>.<ext>
 *
 * The user's original filename is never used as the identifier. It is
 * untrusted, it collides, and it can carry characters with meaning in a path.
 * Only its extension is ever consulted, and only after being validated.
 */
function buildFileName({ ownerId, originalName, mimeType }) {
  const fromMime = EXTENSION_BY_MIME[String(mimeType || "").toLowerCase()];
  const fromName = path.extname(originalName || "").toLowerCase();
  let ext = fromMime || fromName || ".bin";
  if (!SAFE_EXTENSION.test(ext)) ext = ".bin";

  const owner = String(ownerId || "file").replace(/[^a-zA-Z0-9]/g, "").slice(0, 32) || "file";
  const stamp = Math.floor(Date.now() / 1000);
  const unique = crypto.randomBytes(3).toString("hex");

  return { fileName: `${owner}_${stamp}_${unique}${ext}`, ext };
}

/**
 * Uploads a buffer to one of the centralized folders and returns the metadata
 * block to store on the record.
 *
 * VERIFICATION is deliberate: the returned id is read back from Drive before
 * this resolves. An upload that reports success but leaves nothing retrievable
 * must never be recorded in MongoDB as migrated — that is exactly how a file
 * gets "migrated" into nothing.
 *
 * @throws if the upload fails or the file cannot be confirmed afterwards, so
 *         callers leave the existing record and local file untouched.
 */
async function storeFile({
  buffer,
  originalName,
  mimeType,
  folder,          // key of FOLDERS, or an explicit array of segments
  ownerId,         // the id the filename is prefixed with
  recordId,        // the owning record, recorded in appProperties
  kind,            // e.g. "payment-slip" — recorded in appProperties
  uploadedBy,
}) {
  if (!buffer || !buffer.length) throw new Error("No file data to upload.");

  const folderSegments = Array.isArray(folder) ? folder : FOLDERS[folder];
  if (!folderSegments) throw new Error(`Unknown Drive folder "${folder}".`);

  const { fileName, ext } = buildFileName({ ownerId, originalName, mimeType });

  const uploaded = await googleDriveService.uploadFile({
    buffer,
    originalName: fileName,
    extension: ext,
    mimeType: mimeType || "application/octet-stream",
    folderSegments,
    // null: the record is identified by the filename prefix and appProperties,
    // not by a folder of its own.
    recordId: null,
    appProperties: {
      kind: kind || "file",
      ownerId: String(ownerId || ""),
      recordId: String(recordId || ""),
    },
  });

  const present = await googleDriveService.fileExists(uploaded.fileId);
  if (!present) {
    throw new Error(`Drive reported an upload (${uploaded.fileId}) that could not be read back.`);
  }

  const meta = {
    storageProvider: "drive",
    driveFileId: uploaded.fileId,
    fileName: uploaded.fileName,
    mimeType: uploaded.mimeType || mimeType || "application/octet-stream",
    fileSize: uploaded.size || buffer.length,
    uploadedAt: new Date(),
  };
  if (uploadedBy) meta.uploadedBy = uploadedBy;

  return { meta, fileId: uploaded.fileId, fileName: uploaded.fileName };
}

/**
 * The additive metadata sub-schema every migrated category uses. Identical in
 * shape to the profileImageFile block Phase 0/1 introduced, so there is exactly
 * one storage representation across the whole system.
 */
function driveFileSchema(mongoose) {
  return {
    storageProvider: { type: String, enum: ["local", "drive"], default: "local" },
    driveFileId: { type: String, default: "" },
    fileName: { type: String, default: "" },
    mimeType: { type: String, default: "" },
    fileSize: { type: Number, default: 0 },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    uploadedAt: { type: Date, default: null },
  };
}

/** True when a record already has a usable Drive reference — never re-upload. */
function alreadyOnDrive(meta) {
  return meta?.storageProvider === "drive" && Boolean(meta.driveFileId);
}

module.exports = { FOLDERS, EXTENSION_BY_MIME, buildFileName, storeFile, driveFileSchema, alreadyOnDrive };
