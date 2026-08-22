const path = require("path");
const { Readable } = require("stream");
const { google } = require("googleapis");

// Centralized Google Drive file storage for the LMS. This is the ONLY
// place that talks to Drive directly — the Teacher study-material upload
// and the Student submission upload both go through the exact same
// uploadFile() here, and both download paths go through the same
// downloadFile(). Neither controller knows anything about Drive itself.
//
//   Teacher upload   -> googleDriveService.uploadFile()
//   Student upload   -> googleDriveService.uploadFile()
//   Teacher download -> googleDriveService.downloadFile()
//   Student download -> googleDriveService.downloadFile()
//
// AUTH MODEL: one app-owned Google account authorizes this app once, and
// its refresh token is stored server-side in GOOGLE_DRIVE_REFRESH_TOKEN.
// This reuses the same OAuth2 pattern config/googleAuth.js already uses
// for Calendar and config/youtubeAuth.js uses for YouTube — no new
// credential type is introduced. A service account is deliberately NOT
// used: service accounts have no Drive storage quota of their own, so
// uploading as one fails with "Service Accounts do not have storage
// quota" unless a Google Workspace Shared Drive is available.
//
// Nothing here is ever exposed to the frontend — the refresh token never
// leaves the server, and file bytes are streamed back through the backend
// so Drive files never need to be made link-public.

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";

// Where uploads land. Optional: when unset, files go to the app account's
// My Drive root. Setting it keeps everything tidily inside one folder.
const ROOT_FOLDER_ID = process.env.GOOGLE_DRIVE_FOLDER_ID || null;

const FOLDER_MIME = "application/vnd.google-apps.folder";

let driveClient = null;

// Builds (once) an authorized Drive v3 client from the stored refresh
// token. Access tokens are minted automatically from it as needed, so
// there is no token lifecycle to manage here.
function getDrive() {
  if (driveClient) return driveClient;

  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_DRIVE_REFRESH_TOKEN } = process.env;

  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    throw new Error("GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET are not set in backend/.env.");
  }
  if (!GOOGLE_DRIVE_REFRESH_TOKEN) {
    throw new Error(
      "GOOGLE_DRIVE_REFRESH_TOKEN is not set. Run: node scripts/getDriveRefreshToken.js"
    );
  }

  const auth = new google.auth.OAuth2(
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_DRIVE_REDIRECT_URI || "http://localhost:5555/oauth2callback"
  );
  auth.setCredentials({ refresh_token: GOOGLE_DRIVE_REFRESH_TOKEN });

  driveClient = google.drive({ version: "v3", auth });
  return driveClient;
}

// Builds a safe filename from a user-supplied original name. No part of
// the user's input is ever used as a folder or path segment — "..", "/"
// and "\" cannot survive this, which is what makes path traversal
// impossible regardless of what a client sends as the filename.
//
// `extension` defaults to ".pdf" so the two original callers (study materials
// and student submissions, both PDF-only) behave exactly as they always have.
// Profile photos pass their own image extension instead.
function safeFileName(originalName, extension = ".pdf") {
  const raw = String(originalName || "file");
  const base = path
    .basename(raw, path.extname(raw))
    .replace(/[^a-zA-Z0-9-_]+/g, "_")
    .slice(0, 80);
  const ext = String(extension || ".pdf").toLowerCase();
  // The extension is caller-supplied, never user-supplied, but it is still
  // constrained here so a stray value cannot introduce a path segment.
  const safeExt = /^\.[a-z0-9]{1,8}$/.test(ext) ? ext : ".pdf";
  return `${base || "file"}${safeExt}`;
}

// Folder ids are stable, so resolving the same folder on every upload
// would be a wasted API round-trip. Cached per process.
const folderCache = new Map();

// Finds a subfolder by name under `parentId`, creating it if absent.
async function ensureFolder(name, parentId) {
  const cacheKey = `${parentId || "root"}/${name}`;
  if (folderCache.has(cacheKey)) return folderCache.get(cacheKey);

  const drive = getDrive();

  // Escape single quotes — a folder name is interpolated into a Drive
  // query string, and an unescaped quote would break (or alter) the query.
  const escaped = String(name).replace(/'/g, "\\'");
  const q = [
    `name = '${escaped}'`,
    `mimeType = '${FOLDER_MIME}'`,
    "trashed = false",
    `'${parentId || "root"}' in parents`,
  ].join(" and ");

  const { data } = await drive.files.list({
    q,
    fields: "files(id, name)",
    pageSize: 1,
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  });

  let folderId = data.files?.[0]?.id;

  if (!folderId) {
    const created = await drive.files.create({
      requestBody: {
        name: String(name),
        mimeType: FOLDER_MIME,
        parents: [parentId || "root"],
      },
      fields: "id",
      supportsAllDrives: true,
    });
    folderId = created.data.id;
  }

  folderCache.set(cacheKey, folderId);
  return folderId;
}

/**
 * Uploads a PDF buffer to Google Drive. Used identically by the Teacher
 * study-material upload and the Student submission upload.
 *
 * `folderSegments` are the folder names to nest the file under, e.g.
 * ["Study Materials", "<teacherId>"] or ["Student Submissions", "<studentId>"].
 * A folder per material/submission is deliberately NOT created — that
 * would mean thousands of folders and an extra API call per upload. The
 * owning record's id is instead encoded in the filename and in
 * appProperties, so a file is still traceable back to its record from the
 * Drive UI alone.
 *
 * Returns { fileId, fileName, folderId, logicalPath, size, mimeType }.
 * `fileId` is the value MongoDB stores and the only thing needed later.
 */
async function uploadFile({
  buffer,
  originalName,
  mimeType,
  folderSegments = [],
  recordId,
  appProperties = {},
  // Optional. Omitted -> ".pdf", i.e. the historical behaviour.
  extension,
}) {
  if (!buffer || !buffer.length) {
    throw new Error("No file data to upload.");
  }

  const drive = getDrive();

  // Resolve the nested folder chain, creating any missing level.
  let parentId = ROOT_FOLDER_ID;
  for (const segment of folderSegments) {
    parentId = await ensureFolder(segment, parentId);
  }

  const cleanName = safeFileName(originalName, extension);
  const driveName = recordId ? `${recordId}__${cleanName}` : cleanName;
  const logicalPath = [...folderSegments, recordId, cleanName].filter(Boolean).join("/");

  const { data } = await drive.files.create({
    requestBody: {
      name: driveName,
      parents: parentId ? [parentId] : undefined,
      mimeType: mimeType || "application/pdf",
      description: `Uploaded by the Tuition LMS — ${logicalPath}`,
      // Custom metadata, private to this app. Lets a file be traced back
      // to its Mongo record without consulting the database.
      appProperties: {
        logicalPath,
        ...Object.fromEntries(Object.entries(appProperties).map(([k, v]) => [k, String(v)])),
      },
    },
    media: {
      mimeType: mimeType || "application/pdf",
      // Streamed from the in-memory buffer — the file is never written to
      // the backend's local disk at any point.
      body: Readable.from(buffer),
    },
    fields: "id, name, size, mimeType",
    supportsAllDrives: true,
  });

  return {
    fileId: data.id,
    fileName: driveName,
    folderId: parentId,
    logicalPath,
    size: Number(data.size) || buffer.length,
    mimeType: data.mimeType || mimeType || "application/pdf",
  };
}

// True/false without throwing on a genuinely-missing file, so callers can
// show "no longer available" instead of a 500. Any other Drive error
// (network, auth) still propagates — those are not "file is missing".
async function fileExists(fileId) {
  if (!fileId) return false;
  try {
    await getDrive().files.get({ fileId, fields: "id, trashed", supportsAllDrives: true });
    return true;
  } catch (err) {
    if (err?.code === 404 || err?.response?.status === 404) return false;
    throw err;
  }
}

/**
 * Opens a readable stream of a Drive file's bytes. Used identically by the
 * Teacher and Student download paths.
 *
 * Drive has no signed-URL equivalent, so bytes are streamed back through
 * the backend rather than handing the browser a direct link. That is the
 * secure option here: the file stays private in Drive (never shared with
 * "anyone with the link"), and every byte still passes through this app's
 * existing authorization checks. Returns null when the file is gone.
 */
async function downloadFile(fileId) {
  if (!fileId) return null;

  const drive = getDrive();

  let meta;
  try {
    const res = await drive.files.get({
      fileId,
      fields: "id, name, size, mimeType, trashed",
      supportsAllDrives: true,
    });
    meta = res.data;
  } catch (err) {
    if (err?.code === 404 || err?.response?.status === 404) return null;
    throw err;
  }

  // A trashed file still resolves by id but is effectively gone.
  if (meta.trashed) return null;

  const res = await drive.files.get(
    { fileId, alt: "media", supportsAllDrives: true },
    { responseType: "stream" }
  );

  return { stream: res.data, meta };
}

// Best-effort delete — a Drive-side failure (already gone, transient
// network error) never blocks the caller's own database deletion.
async function deleteFile(fileId) {
  if (!fileId) return;
  try {
    await getDrive().files.delete({ fileId, supportsAllDrives: true });
  } catch (err) {
    console.log("Drive delete warning (non-fatal):", err.message);
  }
}

module.exports = {
  DRIVE_SCOPE,
  ROOT_FOLDER_ID,
  getDrive,
  safeFileName,
  ensureFolder,
  uploadFile,
  fileExists,
  downloadFile,
  deleteFile,
};
