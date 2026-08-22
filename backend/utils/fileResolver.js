const fs = require("fs");
const path = require("path");
const googleDriveService = require("../services/googleDriveService");

// The one place that answers "where does this file physically live, and how do
// I read it back". Two storage backends coexist during the migration:
//
//   storageProvider === "drive" -> Google Drive        (the target for all files)
//   storageProvider === "local" -> backend/uploads/    (being migrated away)
//
// Nothing here changes how an existing file is served — the Drive branch calls
// the same googleDriveService the study-material and written-answer downloads
// have always used, and the local branch reads backend/uploads/ exactly as the
// static mount does. It exists so a controller can hold a record with either
// provider and read it without repeating that if/else, and so that when a
// category is migrated only its stored metadata changes, not its readers.

const UPLOADS_DIR = path.join(__dirname, "..", "uploads");

// Some local files were written into a materials/ subfolder rather than the
// flat uploads/ root (the written-answer uploads that predate Drive), so both
// are searched before a file is declared missing.
const LOCAL_SEARCH_DIRS = [UPLOADS_DIR, path.join(UPLOADS_DIR, "materials")];

// Local files carry no stored MIME type — only a filename — so it is inferred
// from the extension. Without this an image came back as
// application/octet-stream and would not render in an <img>.
const MIME_BY_EXT = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

function mimeFromName(name) {
  return MIME_BY_EXT[path.extname(name || "").toLowerCase()] || "application/octet-stream";
}

/**
 * Finds a local file by bare filename. path.basename() is applied first so a
 * stored value can never escape the uploads directory, whatever it contains.
 */
function findLocal(name) {
  const safe = path.basename(name || "");
  if (!safe) return null;
  for (const dir of LOCAL_SEARCH_DIRS) {
    const candidate = path.join(dir, safe);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

/**
 * The provider for a record, defaulting to "local".
 *
 * Accepts either a record with a top-level storageProvider (StudyMaterial,
 * StudentMaterialSubmission) or a nested metadata block (profileImageFile).
 */
function providerOf(record, nestedKey) {
  if (!record) return "local";
  const nested = nestedKey ? record[nestedKey] : null;
  return nested?.storageProvider || record.storageProvider || "local";
}

/** Collects a readable stream into a single Buffer. */
function streamToBuffer(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on("data", (chunk) => chunks.push(chunk));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
  });
}

/**
 * Reads a file's bytes, whichever backend holds it.
 *
 * @param {object} locator
 *   { provider, driveFileId, localFileName, fileName, mimeType }
 * @returns {{buffer, mimeType, fileName}}
 *
 * Throws with statusCode 404 when the file is genuinely gone, so routes can
 * answer "no longer available" instead of a 500. There are known records whose
 * local file is missing (reported in the Phase 0 audit); this is what makes
 * them fail cleanly rather than crash a page.
 */
async function readFile(locator) {
  const { provider = "local", driveFileId, localFileName, fileName, mimeType } = locator;

  if (provider === "drive") {
    if (!driveFileId) {
      const err = new Error("This record has no Drive file id.");
      err.statusCode = 404;
      throw err;
    }

    // googleDriveService.downloadFile() returns { stream, meta } — the same
    // shape the study-material and written-answer controllers pipe straight to
    // the response. This function's contract is a buffer instead (its callers
    // set Content-Length and send in one go), so the stream is collected here.
    const file = await googleDriveService.downloadFile(driveFileId);
    if (!file) {
      const err = new Error("That file is no longer available.");
      err.statusCode = 404;
      throw err;
    }

    return {
      buffer: await streamToBuffer(file.stream),
      mimeType: file.meta?.mimeType || mimeType || mimeFromName(fileName),
      fileName: file.meta?.name || fileName || "file",
    };
  }

  const target = findLocal(localFileName || fileName);
  if (!target) {
    const err = new Error("That file is no longer on the server.");
    err.statusCode = 404;
    throw err;
  }

  return {
    buffer: fs.readFileSync(target),
    mimeType: mimeType || mimeFromName(target),
    fileName: fileName || path.basename(target),
  };
}

/**
 * True when the file is actually retrievable. Never throws — useful for
 * flagging "file missing" in a list without a failed request.
 */
async function exists(locator) {
  const { provider = "local", driveFileId, localFileName, fileName } = locator;
  try {
    if (provider === "drive") return await googleDriveService.fileExists(driveFileId);
    return Boolean(findLocal(localFileName || fileName));
  } catch (err) {
    return false;
  }
}

/**
 * Deletes the underlying file. Returns true when it is gone (including when
 * already absent) — removing a record whose file has already vanished should
 * not fail the request.
 *
 * NOTE: nothing calls this during Phase 0. No local file and no Drive file is
 * deleted until that cleanup is explicitly approved.
 */
async function removeFile(locator) {
  const { provider = "local", driveFileId, localFileName, fileName } = locator;
  try {
    if (provider === "drive") {
      await googleDriveService.deleteFile(driveFileId);
      return true;
    }
    const target = findLocal(localFileName || fileName);
    if (!target) return true;
    fs.unlinkSync(target);
    return true;
  } catch (err) {
    console.log("[fileResolver] delete failed:", err.message);
    return false;
  }
}

module.exports = { UPLOADS_DIR, mimeFromName, findLocal, providerOf, readFile, exists, removeFile };
