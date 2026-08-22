import { API_ORIGIN } from "../services/api";

// The one place the frontend turns "a file the backend stored" into a URL.
//
// WHY THIS EXISTS
// 21 call sites each built their own `http://localhost:5000/uploads/<name>`
// string. That had two problems:
//
//   1. localhost:5000 is the VIEWER's machine, so every avatar, slip and
//      attachment broke the moment the app was opened from anywhere but the
//      dev box. API_ORIGIN (services/api.js) already solves this for API
//      calls — file URLs simply were not using it.
//   2. It hardcoded the assumption that a file is a local filename in
//      backend/uploads/. As categories move to Google Drive there is no local
//      filename any more, so every one of those 21 sites would have to change
//      again.
//
// So callers no longer say "where is this file"; they hand over the RECORD and
// the helper decides. A record still on local disk resolves to the static
// /uploads path exactly as before; a record moved to Drive resolves to the
// backend's /api/files/* route, which streams the bytes from Drive. Nothing
// about the migration is visible from a component.
//
// SECURITY: no Google credential, token or Drive file id is needed here. The
// frontend only ever names a RECORD; the backend looks up where its file lives
// and applies its own authorization.

/**
 * Encodes a stored path for use in a URL without destroying its separators.
 * Stored names really do contain spaces (e.g. "WhatsApp Image 2026-01-14 at
 * 10.32.10.jpeg"), and a few written-answer files are stored as
 * "materials/<name>", so each segment is encoded on its own.
 */
function encodePath(value) {
  return String(value)
    .split("/")
    .filter(Boolean)
    .map(encodeURIComponent)
    .join("/");
}

/**
 * A file still held in backend/uploads/, addressed by its stored filename.
 *
 * This is the un-migrated path and behaves exactly like the old hardcoded
 * string, minus the hardcoded host. Prefer the record-aware helpers below;
 * use this only where all that exists is a bare filename.
 *
 * @returns the URL, or "" when there is no file (so a caller can fall back to
 *          its own bundled placeholder with a plain `||`).
 */
export function uploadedFileUrl(fileName) {
  if (!fileName) return "";
  // Already absolute (or a data:/blob: URL) — hand it back untouched.
  if (/^(https?:|data:|blob:)/i.test(fileName)) return fileName;
  return `${API_ORIGIN}/uploads/${encodePath(fileName)}`;
}

/** Absolute URL for one of the backend's provider-aware file routes. */
function filesRoute(path) {
  return `${API_ORIGIN}/api/files/${path}`;
}

/**
 * Pulls an id the profile-photo route can look a person up by, whichever shape
 * the API returned: userId may be populated into an object or left a bare id.
 *
 * Falling back to record._id is deliberate and matches the backend, which
 * accepts either the User id or the profile document's own _id. It has to:
 * several existing StudentProfile documents carry no userId field at all, so a
 * userId-only key left their photos unreachable.
 */
function personIdOf(record) {
  // studentId/teacherId are checked because some list payloads key the person
  // that way while `_id` is the ROW's id, not the person's — the teacher's
  // student list sends { id: <enrollmentId>, studentId: <userId> }, and using
  // its _id would look up the wrong document entirely.
  const raw =
    record?.userId ?? record?.studentId ?? record?.teacherId ?? record?.user ?? record?._id;
  if (!raw) return "";
  return String(raw?._id || raw);
}

/**
 * A student's or teacher's profile photo.
 *
 * @param person a student/teacher record, or a bare filename string
 * @param role   "student" | "teacher" — which collection to look the photo up
 *               in when it has moved to Drive
 * @returns the URL, or "" when the person has no photo
 *
 * Resolution order, so this needs no further edits as the migration proceeds:
 *   1. a URL the backend already computed (`profileImageUrl`)
 *   2. an identifiable record -> the backend's provider-aware route
 *   3. a bare filename with nothing to identify the record -> /uploads/<name>
 *
 * WHY (2) DOES NOT TEST FOR DRIVE
 * It used to take the backend route only when the record carried
 * profileImageFile.storageProvider === "drive". That could not survive Phase 1:
 * most list endpoints return `profileImage` alone and omit the metadata block,
 * so a migrated student would fall through to /uploads/<name> — and for a photo
 * uploaded AFTER Phase 1 that name is a Drive filename with no local file
 * behind it, giving a broken image.
 *
 * Deciding local-vs-Drive is the resolver's job on the server, which reads the
 * record itself and always knows. So whenever the person can be identified,
 * the route is used and the answer is correct either way. The /uploads fallback
 * remains only for callers that genuinely have nothing but a filename.
 *
 * The empty-string return for "no photo at all" is preserved exactly, because
 * every call site relies on `|| defaultAvatar` — asking the route for a person
 * with no photo would 404 and render a broken image instead.
 */
export function profilePhotoUrl(person, role = "student") {
  if (!person) return "";
  if (typeof person === "string") return uploadedFileUrl(person);

  if (person.profileImageUrl) return uploadedFileUrl(person.profileImageUrl);

  const meta = person.profileImageFile;
  const hasPhoto = Boolean(meta?.driveFileId || person.profileImage);
  const personId = personIdOf(person);

  if (hasPhoto && personId) {
    const which = role === "teacher" ? "teacher" : "student";
    // Cache-buster. The route addresses a PERSON, not a file, so its URL is
    // identical before and after that person replaces their photo — the
    // browser would keep showing the cached old image indefinitely. Keying it
    // to whatever identifies the current photo makes the URL change exactly
    // when the photo does, and not otherwise (so it still caches normally).
    const version = meta?.driveFileId || person.profileImage || "";
    const suffix = version ? `?v=${encodeURIComponent(String(version).slice(-24))}` : "";
    return `${filesRoute(`profile-photo/${which}/${personId}`)}${suffix}`;
  }

  return uploadedFileUrl(person.profileImage);
}

/** Convenience wrappers, so a call site states which kind of person it has. */
export const studentPhotoUrl = (student) => profilePhotoUrl(student, "student");
export const teacherPhotoUrl = (teacher) => profilePhotoUrl(teacher, "teacher");

/**
 * The file attached to a teacher/material request.
 *
 * @param request a request record, or a bare filename string
 */
export function requestAttachmentUrl(request) {
  if (!request) return "";
  if (typeof request === "string") return uploadedFileUrl(request);

  const meta = request.attachmentFile;
  const hasAttachment = Boolean(meta?.driveFileId || request.attachment);

  // Prefer the backend route whenever the request can be identified — same
  // reasoning as the cover and profile-photo helpers. After Phase 4 the stored
  // `attachment` name of a NEW attachment is a Drive filename with no local
  // file behind it, so the /uploads fallback would 404.
  if (hasAttachment && request._id) {
    return filesRoute(`request-attachment/${request._id}`);
  }
  return uploadedFileUrl(request.attachment);
}

/**
 * A study material's cover image (the Order Material cards).
 *
 * Same reasoning as profilePhotoUrl above: the backend route is preferred
 * whenever the material can be identified, because the server reads the record
 * and always knows whether the cover is on Drive or still in uploads/. Testing
 * for Drive here would break as soon as a list endpoint omits coverImageFile —
 * and after Phase 3 the stored `coverImage` name of a NEW cover has no local
 * file behind it, so that fallback would render a broken image.
 */
export function materialCoverUrl(material) {
  if (!material) return "";
  if (typeof material === "string") return uploadedFileUrl(material);

  const meta = material.coverImageFile;
  const hasCover = Boolean(meta?.driveFileId || material.coverImage);

  if (hasCover && material._id) {
    // Cache-buster: the route addresses a MATERIAL, not a file, so replacing
    // the cover would otherwise keep showing the browser's cached old image.
    const version = meta?.driveFileId || material.coverImage || "";
    const suffix = version ? `?v=${encodeURIComponent(String(version).slice(-24))}` : "";
    return `${filesRoute(`study-material-cover/${material._id}`)}${suffix}`;
  }
  return uploadedFileUrl(material.coverImage);
}

/**
 * The api-instance-relative path for a payment's bank deposit slip.
 *
 * There is DELIBERATELY no function here that builds a plain URL for a slip.
 * A slip is a financial document and its endpoint is JWT + admin/teacher only,
 * so it must always be fetched as an authenticated blob (see
 * usePaymentSlipBlob in components/BankSlipViewer.js). Handing an <img src> a
 * slip URL cannot work — an image request carries no Authorization header — and
 * a "convenient" /uploads/<filename> fallback is exactly the public exposure
 * this replaced.
 */
export function paymentSlipApiPath(paymentId) {
  return `/files/payment-slip/${paymentId}`;
}

/** True when a stored name is a PDF rather than an image. */
export const isPdfFile = (name) => /\.pdf(\?|#|$)/i.test(name || "");
