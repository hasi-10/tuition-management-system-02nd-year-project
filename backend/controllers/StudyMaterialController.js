const fs = require("fs");
const path = require("path");
const { resolveLocalFile, streamFileToResponse } = require("../utils/localFileStream");
const mongoose = require("mongoose");

const StudyMaterial = require("../models/StudyMaterial");
const MaterialRequest = require("../models/MaterialRequest");
const Course = require("../models/Course/course");
const ClassSession = require("../models/ClassSession");
const Enrollment = require("../models/Enrollment/enrollment");
const Notification = require("../models/Notification");
const Teacher = require("../models/Teacher/teacher");
const { filterStudentsByPreference } = require("../utils/notificationPreferences");
// The one shared Google Drive service — the Student submission controller
// imports these exact same functions. Neither controller knows anything
// about Drive beyond this import.
const googleDriveService = require("../services/googleDriveService");
const driveStorage = require("../utils/driveStorage");

// Printed-material cover images live here — the same local uploads/ folder
// and public /uploads/<file> static route teacher profile photos already
// use. This is deliberately NOT Google Drive: only the digital lesson PDF
// goes to Drive.
const UPLOADS_DIR = path.join(__dirname, "..", "uploads");

// Writes an in-memory image buffer to uploads/ and returns the bare
// filename to store on the record. The name is generated here (timestamp +
// extension derived from the MIME type), so no part of the client-supplied
// filename is ever used to build a path — a traversal attempt like
// "../../server.js" cannot escape the folder.
const saveCoverImage = (file) => {
  const extByMime = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
  const ext = extByMime[file.mimetype] || ".jpg";
  const fileName = `cover-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;

  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.writeFileSync(path.join(UPLOADS_DIR, fileName), file.buffer);
  return fileName;
};

// Removes a previously saved cover. Best-effort — a missing file must never
// block the caller's own update/delete.
const removeCoverImage = (fileName) => {
  if (!fileName) return;
  try {
    const target = path.join(UPLOADS_DIR, path.basename(fileName));
    if (fs.existsSync(target)) fs.unlinkSync(target);
  } catch (err) {
    console.log("Cover image delete warning (non-fatal):", err.message);
  }
};

// Legacy local-disk location — still read from for any record whose
// storageProvider is "local" (i.e. uploaded before the Google Drive
// migration, or never migrated). Nothing new is ever written here
// anymore; materialUpload.js now keeps files in memory only.
const MATERIALS_DIR = path.join(__dirname, "..", "uploads", "materials");

// =================================
// UPLOAD STUDY MATERIAL (teacher) — POST /api/study-materials
// One uploaded PDF is the single source of truth for both the soft copy
// and (when hasPrintedVersion is true) the printed copy a student can
// later request; no second file is ever uploaded for printing. The file
// itself now goes straight to Google Drive via the shared
// googleDriveService — req.file.buffer (from materialUpload's
// memoryStorage) is never written to local disk.
// =================================
const uploadStudyMaterial = async (req, res) => {
  try {
    const { courseId, teacherId, lessonTitle, description, hasPrintedVersion, price } = req.body;

    const wantsPrinted = hasPrintedVersion === "true" || hasPrintedVersion === true;

    // A digital lesson still requires its PDF. A printed-only material —
    // listed on the Order Material page as a physical handout — legitimately
    // has none, so the PDF is only mandatory when this isn't printed-only.
    if (!req.file && !wantsPrinted) {
      return res.status(400).json({ success: false, message: "A PDF file is required." });
    }

    if (!courseId || !teacherId || !lessonTitle) {
      return res.status(400).json({ success: false, message: "courseId, teacherId and lessonTitle are required." });
    }

    // Course info is never duplicated by hand — subject/grade/classType are
    // read from the real Course document, same denormalization convention
    // already used by Payment/Quiz/Submission.
    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: "Course not found." });
    }

    // Pre-generate the Mongo _id so the uploaded file can be named after
    // the record it belongs to, making it traceable from the Drive UI
    // alone. safeFileName() (inside the service) strips the original name
    // down to a safe basename; no part of user input ever becomes a folder
    // path, so path traversal is impossible.
    const materialId = new mongoose.Types.ObjectId();

    // The digital PDF goes to Google Drive — only present for materials that
    // actually have one.
    //
    // Phase 7: into the centralized "Study Materials/PDFs" folder rather than
    // a folder per teacher. Materials already sitting under
    // "Study Materials/<teacherId>/" are left exactly where they are — they
    // are on Drive and working, and Phase 9 verifies them rather than moving
    // live data for no functional gain.
    let uploaded = null;
    if (req.file) {
      try {
        const stored = await driveStorage.storeFile({
          buffer: req.file.buffer,
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          folder: "studyMaterialPdfs",
          ownerId: teacherId,
          recordId: materialId,
          kind: "study-material-pdf",
        });
        uploaded = {
          fileId: stored.fileId,
          fileName: stored.fileName,
          logicalPath: `Study Materials/PDFs/${stored.fileName}`,
          folderId: "",
        };
      } catch (driveErr) {
        console.log("Drive upload error:", driveErr);
        return res.status(502).json({
          success: false,
          message: "Unable to upload the study material to Google Drive. Please try again.",
        });
      }
    }

    // Phase 3: the cover image goes to Google Drive (Study Materials/Covers),
    // not the local uploads/ folder. Uploaded and verified before the record
    // is created, so a Drive failure never leaves a material pointing at a
    // cover that does not exist.
    let coverStored = null;
    if (req.coverImageFile) {
      try {
        coverStored = await driveStorage.storeFile({
          buffer: req.coverImageFile.buffer,
          originalName: req.coverImageFile.originalname,
          mimeType: req.coverImageFile.mimetype,
          folder: "studyMaterialCovers",
          ownerId: teacherId,
          recordId: materialId,
          kind: "study-material-cover",
        });
      } catch (coverErr) {
        console.log("Drive cover upload error:", coverErr.message);
        return res.status(502).json({
          success: false,
          message: "Unable to upload the cover image to Google Drive. Please try again.",
        });
      }
    }
    const coverImage = coverStored ? coverStored.fileName : "";

    const material = await StudyMaterial.create({
      _id: materialId,
      courseId,
      teacherId,
      subject: course.subject,
      grade: course.grade,
      classType: course.classType || null,
      lessonTitle,
      description: description || "",
      // Legacy fields kept populated so any code still reading
      // pdfUrl/fileName directly keeps working; driveFileId is the one
      // actually used to resolve the real file below. All of these stay
      // empty for a printed-only material, which has no digital file.
      pdfUrl: uploaded ? uploaded.fileId : "",
      fileName: req.file ? req.file.originalname : "",
      storageProvider: uploaded ? "drive" : "local",
      driveFileId: uploaded ? uploaded.fileId : "",
      storageKey: uploaded ? uploaded.logicalPath : "",
      storageBucket: uploaded ? uploaded.folderId || "" : "",
      originalFileName: req.file ? req.file.originalname : "",
      mimeType: req.file ? req.file.mimetype : "",
      fileSize: req.file ? req.file.size : 0,
      coverImage,
      ...(coverStored ? { coverImageFile: coverStored.meta } : {}),
      // Coerced here because multipart form fields always arrive as strings;
      // anything non-numeric falls back to 0 ("no price shown").
      price: Number(price) > 0 ? Number(price) : 0,
      hasPrintedVersion: wantsPrinted,
    });

    // Notify every actively-enrolled student in this course who still wants
    // study-material notifications. Filtered per student in ONE query — a
    // student who opted out is simply absent from the recipient list, which
    // never affects anyone else in the course.
    const enrollments = await Enrollment.find({ courseId, status: "Active" });
    if (enrollments.length) {
      const recipients = await filterStudentsByPreference(
        enrollments.map((e) => e.studentId),
        "studyMaterialNotifications"
      );

      if (recipients.length) {
        await Notification.insertMany(
          recipients.map((studentId) => ({
            studentId,
            recipientRole: "student",
            type: "StudyMaterialUploaded",
            title: "New Study Material Uploaded",
            message: `"${lessonTitle}" was uploaded for ${course.subject} (${course.grade}).`,
            courseId,
            materialId: material._id,
          }))
        );
      }
    }

    res.status(201).json({ success: true, message: "Study material uploaded successfully", data: material });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: "Unable to upload the study material. Please try again." });
  }
};

// =================================
// GET MATERIALS FOR A COURSE — GET /api/study-materials/course/:courseId
// Used by both the student's Study Materials page (?studentId=... — the
// requireActiveCourseAccess middleware already gated this before it ever
// reaches here) and the teacher/admin viewing their own course's list
// (no studentId query param, so the gate passed through untouched).
// =================================
// This one endpoint feeds two different student pages, which want opposite
// halves of the same list:
//
//   Study Materials ("My Class Tutes" / "Submit Your Answer") -> real lessons
//   Order Material                                            -> printed copies
//
// ?withFile=true returns only materials that actually have a lesson file, i.e.
// it drops the printed-copy-ONLY entries created on the Add Orders page. Those
// carry no pdfUrl and no driveFileId, so listing them under My Class Tutes gave
// the student nothing to open and a "Submit Your Answer" action with no paper
// to answer.
//
// It is opt-in so the default response is byte-for-byte what it always was and
// Order Material (which filters for hasPrintedVersion) is unaffected. A lesson
// that has a file AND offers a printed copy is a real lesson, so it is kept —
// the test is "has a file", not "is not printed".
const getMaterialsForCourse = async (req, res) => {
  try {
    const query = { courseId: req.params.courseId };

    if (req.query.withFile === "true") {
      query.$or = [
        { pdfUrl: { $nin: ["", null] } },
        { driveFileId: { $nin: ["", null] } },
      ];
    }

    const materials = await StudyMaterial.find(query).sort({ createdAt: -1 });
    res.json({ success: true, data: materials });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET MATERIALS UPLOADED BY A TEACHER — GET /api/study-materials/teacher/:teacherId
// =================================
const getMaterialsForTeacher = async (req, res) => {
  try {
    const materials = await StudyMaterial.find({ teacherId: req.params.teacherId }).sort({ createdAt: -1 });
    res.json({ success: true, data: materials });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET ALL MATERIALS (admin) — GET /api/study-materials
// StudyMaterial itself never stored a denormalized teacherName (neither
// the model nor the Teacher upload form ever set one), so the uploader's
// display name is resolved here via the existing teacherId reference —
// reusing that relationship, not adding a new field. A manual lookup map
// is used instead of .populate() (StudyMaterial.teacherId's ref string
// is "Teacher", but the model is actually registered lowercase as
// "teacher" — a pre-existing mismatch elsewhere in this codebase, left
// alone rather than touching the model; this matches the same
// find-by-ids-then-map pattern already used throughout the backend).
// =================================
const getAllMaterials = async (req, res) => {
  try {
    const materials = await StudyMaterial.find().sort({ createdAt: -1 });

    const teacherIds = [...new Set(materials.map((m) => m.teacherId?.toString()).filter(Boolean))];
    const teachers = await Teacher.find({ _id: { $in: teacherIds } }).select("name");
    const teacherNameById = {};
    teachers.forEach((t) => (teacherNameById[t._id.toString()] = t.name));

    const data = materials.map((m) => {
      const obj = m.toObject();
      obj.teacherName = teacherNameById[m.teacherId?.toString()] || "Teacher";
      return obj;
    });

    res.json({ success: true, data });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// GET ONE MATERIAL BY ID — GET /api/study-materials/:id
// =================================
const getMaterialById = async (req, res) => {
  try {
    const material = await StudyMaterial.findById(req.params.id);
    if (!material) {
      return res.status(404).json({ success: false, message: "Study material could not be found." });
    }
    res.json({ success: true, data: material });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// =================================
// UPDATE STUDY MATERIAL (teacher/admin) — PUT /api/study-materials/:id
// A new PDF is optional — editing the title/description/printed flag
// doesn't require re-uploading the file.
// =================================
const updateStudyMaterial = async (req, res) => {
  try {
    const material = await StudyMaterial.findById(req.params.id);
    if (!material) {
      return res.status(404).json({ success: false, message: "Study material could not be found." });
    }

    const { lessonTitle, description, hasPrintedVersion, price } = req.body;
    if (lessonTitle !== undefined) material.lessonTitle = lessonTitle;
    if (description !== undefined) material.description = description;
    if (hasPrintedVersion !== undefined) {
      material.hasPrintedVersion = hasPrintedVersion === "true" || hasPrintedVersion === true;
    }
    if (price !== undefined) {
      material.price = Number(price) > 0 ? Number(price) : 0;
    }

    if (req.file) {
      // Replacing the PDF — upload the new file to Drive first, and only
      // remove whatever the old file was (a Drive file, or — for a
      // pre-migration record — a local file) once the new one is safely
      // stored, so a failed upload never leaves the material with no file
      // at all.
      let uploaded;
      try {
        // Phase 7: replacements also land in "Study Materials/PDFs".
        const stored = await driveStorage.storeFile({
          buffer: req.file.buffer,
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          folder: "studyMaterialPdfs",
          ownerId: material.teacherId,
          recordId: material._id,
          kind: "study-material-pdf",
        });
        uploaded = {
          fileId: stored.fileId,
          fileName: stored.fileName,
          logicalPath: `Study Materials/PDFs/${stored.fileName}`,
          folderId: "",
        };
      } catch (driveErr) {
        console.log("Drive upload error:", driveErr);
        return res.status(502).json({
          success: false,
          message: "Unable to upload the replacement file to Google Drive. Please try again.",
        });
      }

      // The superseded file. A previous DRIVE copy is deleted, as before, so
      // replacing a PDF does not accumulate orphans on Drive.
      //
      // A previous LOCAL file is now deliberately KEPT. During the migration
      // every local file is a backup copy, and this line used to delete the
      // very file a record had just been migrated from. Removing local
      // backups is Phase 11, on explicit approval.
      if (material.storageProvider === "drive" && material.driveFileId) {
        await googleDriveService.deleteFile(material.driveFileId);
      }

      material.pdfUrl = uploaded.fileId;
      material.fileName = req.file.originalname;
      material.storageProvider = "drive";
      material.driveFileId = uploaded.fileId;
      material.storageKey = uploaded.logicalPath;
      material.storageBucket = uploaded.folderId || "";
      material.originalFileName = req.file.originalname;
      material.mimeType = req.file.mimetype;
      material.fileSize = req.file.size;
    }

    // Replacing / adding the cover image — Phase 3 sends it to Google Drive.
    //
    // The previous cover is deliberately NOT deleted any more. During the
    // migration local files are backups: removeCoverImage() would have deleted
    // the very local file this material was just migrated from, and no Drive
    // file is ever deleted here either. Cleanup is Phase 11, on approval.
    if (req.coverImageFile) {
      try {
        const stored = await driveStorage.storeFile({
          buffer: req.coverImageFile.buffer,
          originalName: req.coverImageFile.originalname,
          mimeType: req.coverImageFile.mimetype,
          folder: "studyMaterialCovers",
          ownerId: material.teacherId || material._id,
          recordId: material._id,
          kind: "study-material-cover",
        });
        material.coverImageFile = stored.meta;
        material.coverImage = stored.fileName;
      } catch (coverErr) {
        console.log("Drive cover upload error:", coverErr.message);
        return res.status(502).json({
          success: false,
          message: "Unable to upload the cover image to Google Drive. Please try again.",
        });
      }
    }

    await material.save();
    res.json({ success: true, message: "Study material updated successfully", data: material });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: "Unable to update the study material. Please try again." });
  }
};

// =================================
// DELETE STUDY MATERIAL (teacher/admin) — DELETE /api/study-materials/:id
// =================================
const deleteStudyMaterial = async (req, res) => {
  try {
    // Look the record up BEFORE deleting so ownership can be checked.
    //
    // The route only requires the caller to be a teacher OR admin, which on
    // its own would let any teacher delete any other teacher's material. An
    // admin may delete anything; a teacher may only delete their own.
    const material = await StudyMaterial.findById(req.params.id);
    if (!material) {
      return res.status(404).json({ success: false, message: "Study material could not be found." });
    }

    if (req.user?.role === "teacher") {
      const teacher = await Teacher.findOne({ userId: req.user.id });
      if (!teacher || String(material.teacherId) !== String(teacher._id)) {
        return res.status(403).json({
          success: false,
          message: "You can only delete study materials you uploaded.",
        });
      }
    }

    await StudyMaterial.deleteOne({ _id: material._id });

    if (material.storageProvider === "drive" && material.driveFileId) {
      await googleDriveService.deleteFile(material.driveFileId);
    } else if (material.pdfUrl) {
      const filePath = path.join(MATERIALS_DIR, path.basename(material.pdfUrl));
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }

    // The cover image is a separate file — removed too, so a deleted material
    // doesn't leave an orphaned thumbnail behind.
    //
    // Once a cover is on Drive, its Drive copy is what gets deleted (mirroring
    // how the lesson PDF is handled a few lines above) and the LOCAL file is
    // deliberately left alone: during the migration that local file is the
    // backup copy, and deleting backups is Phase 11, on explicit approval.
    if (material.coverImageFile?.storageProvider === "drive" && material.coverImageFile.driveFileId) {
      await googleDriveService.deleteFile(material.coverImageFile.driveFileId);
    } else {
      removeCoverImage(material.coverImage);
    }

    res.json({ success: true, message: "Study material deleted successfully" });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: "Unable to delete the study material. Please try again." });
  }
};

// =================================
// VIEW / DOWNLOAD — shared resolver
// GET /api/study-materials/:id/view    (inline)
// GET /api/study-materials/:id/download (attachment)
// Serves BOTH audiences off one code path: a student downloading a lesson
// PDF and a teacher/admin downloading the same PDF hit this same resolver.
// Authorization has already happened before this runs —
// requireActiveCourseAccess gates a student caller on active payment for
// that specific course, while a teacher/admin passes through it untouched —
// so this only resolves and serves the actual file.
//
// For a "drive" record the bytes are streamed back through this backend
// rather than redirecting the browser to Google. That is deliberate: Drive
// has no signed-URL equivalent, and the alternative (sharing the file as
// "anyone with the link") would make every PDF publicly readable to anyone
// who ever saw a URL. Streaming keeps each file private to the app account
// and keeps every download behind the authorization checks above.
//
// For a pre-migration "local" record, the original disk-streaming behavior
// is kept as a fallback until it's migrated.
// =================================
const resolveAndSendMaterialFile = async (req, res, { inline }) => {
  try {
    const material = await StudyMaterial.findById(req.params.id);
    if (!material) {
      return res.status(404).json({ success: false, message: "Study material could not be found." });
    }

    const displayName = material.fileName || material.originalFileName || `${material.lessonTitle}.pdf`;
    const contentDisposition = inline
      ? "inline"
      : `attachment; filename="${displayName.replace(/"/g, "")}"`;

    if (material.storageProvider === "drive" && material.driveFileId) {
      let file;
      try {
        file = await googleDriveService.downloadFile(material.driveFileId);
      } catch (driveErr) {
        console.log("Drive download error:", driveErr);
        return res.status(502).json({
          success: false,
          message: "Unable to download the study material. Please try again.",
        });
      }

      if (!file) {
        return res.status(404).json({ success: false, message: "Study material file is no longer available." });
      }

      res.setHeader("Content-Type", material.mimeType || file.meta.mimeType || "application/pdf");
      res.setHeader("Content-Disposition", contentDisposition);
      if (file.meta.size) res.setHeader("Content-Length", file.meta.size);

      // A failure part-way through the stream can't be turned into a JSON
      // error — headers are already sent — so just close the response
      // rather than leaving the browser hanging on a half-finished file.
      file.stream.on("error", (streamErr) => {
        console.log("Drive stream error:", streamErr);
        res.destroy();
      });

      return file.stream.pipe(res);
    }

    // Legacy local-disk fallback.
    //
    // resolveLocalFile returns null for an empty/blank pdfUrl. A printed-only
    // material stores "" here, which used to resolve to MATERIALS_DIR itself —
    // existsSync said yes, and streaming a directory crashed the server.
    const filePath = resolveLocalFile(MATERIALS_DIR, material.pdfUrl);
    if (!filePath) {
      return res.status(404).json({ success: false, message: "Study material file is no longer available." });
    }

    res.setHeader("Content-Type", material.mimeType || "application/pdf");
    res.setHeader("Content-Disposition", contentDisposition);
    streamFileToResponse(filePath, res);
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: "Unable to download the study material. Please try again." });
  }
};

const viewMaterial = (req, res) => resolveAndSendMaterialFile(req, res, { inline: true });
const downloadMaterial = (req, res) => resolveAndSendMaterialFile(req, res, { inline: false });

// Cover images need no endpoint of their own: they are plain files in
// uploads/, already served by server.js's existing
// app.use("/uploads", express.static(...)) — the same way teacher profile
// photos are. The frontend builds <API_ORIGIN>/uploads/<coverImage>.

// =================================
// ADMIN OVERVIEW — GET /api/study-materials/admin/overview
// One row per course: real material count, real recording count (reuses
// the same ClassSession.recordingUrl check the Recording module already
// uses — no second recordings system), real printed-request count.
// Powers AdminStudyMaterials.js without hardcoding any of it.
// =================================
const getAdminOverview = async (req, res) => {
  try {
    const [materials, requests, sessionsWithRecordings, activeCourses] = await Promise.all([
      StudyMaterial.find(),
      MaterialRequest.find(),
      ClassSession.find({ recordingUrl: { $ne: "" } }).select("courseId"),
      Course.find({ isActive: true }),
    ]);

    // Every currently-active course is shown (including ones with zero
    // uploads yet, so admin can see the gap) — plus any course that has
    // real materials/requests even if it's since been deactivated, so
    // uploaded content is never silently dropped from "view all".
    const materialCourseIds = materials.map((m) => m.courseId.toString());
    const requestCourseIds = requests.map((r) => r.courseId.toString());
    const activeCourseIds = activeCourses.map((c) => c._id.toString());
    const extraCourseIds = [...new Set([...materialCourseIds, ...requestCourseIds])].filter(
      (id) => !activeCourseIds.includes(id)
    );
    const extraCourses = extraCourseIds.length ? await Course.find({ _id: { $in: extraCourseIds } }) : [];
    const courses = [...activeCourses, ...extraCourses];

    const countBy = (list, keyFn) => {
      const map = {};
      list.forEach((item) => {
        const key = keyFn(item);
        if (!key) return;
        map[key] = (map[key] || 0) + 1;
      });
      return map;
    };

    const materialCounts = countBy(materials, (m) => m.courseId.toString());
    const requestCounts = countBy(requests, (r) => r.courseId.toString());
    const recordingCounts = countBy(sessionsWithRecordings, (s) => s.courseId.toString());

    const overview = courses.map((course) => ({
      id: course._id,
      className: `${course.subject} (${course.grade}${course.classType ? ` – ${course.classType}` : ""})`,
      teacher: course.teacherName,
      subject: course.subject,
      grade: course.grade,
      classType: course.classType || null,
      documents: materialCounts[course._id.toString()] || 0,
      recordings: recordingCounts[course._id.toString()] || 0,
      printed: requestCounts[course._id.toString()] || 0,
    }));

    res.json({ success: true, data: overview });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  uploadStudyMaterial,
  getMaterialsForCourse,
  getMaterialsForTeacher,
  getAllMaterials,
  getMaterialById,
  updateStudyMaterial,
  deleteStudyMaterial,
  viewMaterial,
  downloadMaterial,
  getAdminOverview,
};
