const fs = require("fs");
const path = require("path");

// Safely resolves a stored filename inside a base upload directory.
//
// Guards the exact crash this was written for: a record whose stored filename
// is empty (e.g. a printed-only StudyMaterial with no digital PDF) made
//
//     path.join(BASE_DIR, path.basename(""))   ->   BASE_DIR
//
// resolve to the DIRECTORY itself. fs.existsSync() then returned true, so the
// "file is no longer available" guard passed, and fs.createReadStream() on a
// directory emitted EISDIR. Nothing was listening for that stream's "error"
// event, so Node treated it as an unhandled 'error' and killed the whole
// server process.
//
// Returns null when there is nothing safe to serve, so callers answer with
// their existing 404 instead of streaming.
function resolveLocalFile(baseDir, storedName) {
  const name = path.basename(String(storedName || "").trim());
  // Empty, "." and ".." all resolve to a directory rather than a file.
  if (!name || name === "." || name === "..") return null;

  const filePath = path.join(baseDir, name);

  // path.basename() already strips directory separators, so traversal is not
  // reachable — this is belt-and-braces in case a caller passes a raw value.
  const rel = path.relative(baseDir, filePath);
  if (rel.startsWith("..") || path.isAbsolute(rel)) return null;

  let stat;
  try {
    stat = fs.statSync(filePath);
  } catch (_) {
    return null; // missing file
  }
  if (!stat.isFile()) return null; // directory, socket, etc.

  return filePath;
}

// Streams a file to the response with an error handler attached.
//
// Without the handler, ANY read error (EISDIR, EACCES, a file deleted
// mid-request) is an unhandled 'error' event that crashes the process. Here it
// ends the response instead, leaving the server running.
function streamFileToResponse(filePath, res) {
  const stream = fs.createReadStream(filePath);

  stream.on("error", (err) => {
    console.log("Local file stream error:", err.code || err.message, filePath);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: "Unable to read this file. Please try again." });
    } else {
      res.destroy();
    }
  });

  stream.pipe(res);
  return stream;
}

module.exports = { resolveLocalFile, streamFileToResponse };
