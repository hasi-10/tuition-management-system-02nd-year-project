require("dotenv").config();
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

const StudentProfile = require("../models/StudentProfile");
const Teacher = require("../models/Teacher/teacher");
const googleDriveService = require("../services/googleDriveService");
const { uploadProfilePhoto } = require("../utils/profilePhotoStorage");
const { mimeFromName, findLocal } = require("../utils/fileResolver");
const { PHOTO_EXTENSIONS } = require("../middleware/profilePhotoUpload");

// Phase 1 migration: copies every LOCAL student/teacher profile photo into
// Google Drive and records the Drive metadata on its own document.
//
// SAFETY — this script never destroys anything:
//   * the local file in backend/uploads/ is left exactly where it is
//   * `profileImage` keeps its ORIGINAL local filename, so every reader that
//     still resolves a photo by name goes on working against a file that is
//     really there
//   * only profileImageFile (the additive metadata block) is written
//   * a record whose local file is missing is REPORTED, never guessed at,
//     never blanked, never deleted
//   * a record already on Drive is skipped, so re-running is safe and will
//     not create a second copy
//
// If any single photo fails, that record is left completely untouched and the
// run carries on — one bad file cannot roll back the others or abort the job.
//
// Usage:
//   node scripts/migrateProfilePhotosToDrive.js --dry-run   (report only)
//   node scripts/migrateProfilePhotosToDrive.js             (perform)
//   node scripts/migrateProfilePhotosToDrive.js --limit 5   (first N of each)

const DRY_RUN = process.argv.includes("--dry-run");
const limitArg = process.argv.indexOf("--limit");
const LIMIT = limitArg > -1 ? Number(process.argv[limitArg + 1]) || 0 : 0;

const report = {
  students: { migrated: 0, skipped: 0, missing: [], failed: [] },
  teachers: { migrated: 0, skipped: 0, missing: [], failed: [] },
};

/** Already on Drive with a real file id — nothing to do. */
function alreadyOnDrive(doc) {
  const meta = doc.profileImageFile;
  return meta?.storageProvider === "drive" && Boolean(meta.driveFileId);
}

async function migrateOne({ doc, role, model, bucket, label }) {
  const localName = doc.profileImage;

  if (alreadyOnDrive(doc)) {
    bucket.skipped += 1;
    console.log(`  skip     ${label} — already on Drive (${doc.profileImageFile.driveFileId})`);
    return;
  }

  if (!localName) {
    // No photo at all. Not a problem and not a "missing file".
    bucket.skipped += 1;
    return;
  }

  // The uploads/ lookup is shared with the resolver, so "where is it" is
  // answered the same way here as when the app serves it.
  const localPath = findLocal(localName);
  if (!localPath) {
    bucket.missing.push({ id: String(doc._id), label, fileName: localName });
    console.log(`  MISSING  ${label} — "${localName}" is not in backend/uploads/`);
    return;
  }

  const ext = path.extname(localName).toLowerCase();
  if (!PHOTO_EXTENSIONS.includes(ext)) {
    bucket.failed.push({ id: String(doc._id), label, fileName: localName, error: `unsupported extension ${ext}` });
    console.log(`  SKIP     ${label} — "${localName}" is not a supported image type (${ext})`);
    return;
  }

  const buffer = fs.readFileSync(localPath);
  const mimeType = mimeFromName(localName);

  if (DRY_RUN) {
    bucket.migrated += 1;
    console.log(`  would    ${label} — ${localName} (${buffer.length} bytes, ${mimeType})`);
    return;
  }

  try {
    // Uploads AND verifies the file is readable back before returning.
    const { profileImageFile, fileId } = await uploadProfilePhoto({
      buffer,
      originalName: localName,
      mimeType,
      role,
      recordId: doc._id,
      uploadedBy: doc.userId || undefined,
    });

    // Second, independent existence check against Drive before MongoDB is
    // touched at all. Belt and braces: nothing is recorded as migrated unless
    // the file can actually be found afterwards.
    const confirmed = await googleDriveService.fileExists(fileId);
    if (!confirmed) {
      throw new Error(`Drive file ${fileId} could not be confirmed after upload`);
    }

    // ONLY the metadata block is written. profileImage keeps the original
    // local filename on purpose — the local file still exists and is still a
    // valid fallback, and nothing that reads the name breaks.
    await model.updateOne({ _id: doc._id }, { $set: { profileImageFile } });

    bucket.migrated += 1;
    console.log(`  ok       ${label} — ${localName} -> Drive ${fileId}`);
  } catch (err) {
    // Record untouched. The local file and the original reference both remain.
    bucket.failed.push({ id: String(doc._id), label, fileName: localName, error: err.message });
    console.log(`  FAILED   ${label} — ${localName}: ${err.message}`);
  }
}

(async () => {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not set.");
  await mongoose.connect(process.env.MONGODB_URI);
  console.log(DRY_RUN ? "DRY RUN — nothing will be written\n" : "MIGRATING profile photos to Google Drive\n");

  // ---------------------------------------------------------------- students
  let students = await StudentProfile.find({
    profileImage: { $exists: true, $nin: ["", null] },
  }).select({ profileImage: 1, profileImageFile: 1, fullName: 1, email: 1, userId: 1 });
  if (LIMIT) students = students.slice(0, LIMIT);

  console.log(`Students with a photo: ${students.length}`);
  for (const doc of students) {
    await migrateOne({
      doc,
      role: "student",
      model: StudentProfile,
      bucket: report.students,
      label: `${doc.fullName || doc.email || doc._id}`,
    });
  }

  // ---------------------------------------------------------------- teachers
  let teachers = await Teacher.find({
    profileImage: { $exists: true, $nin: ["", null] },
  }).select({ profileImage: 1, profileImageFile: 1, name: 1, email: 1, userId: 1 });
  if (LIMIT) teachers = teachers.slice(0, LIMIT);

  console.log(`\nTeachers with a photo: ${teachers.length}`);
  for (const doc of teachers) {
    await migrateOne({
      doc,
      role: "teacher",
      model: Teacher,
      bucket: report.teachers,
      label: `${doc.name || doc.email || doc._id}`,
    });
  }

  // ------------------------------------------------------------------ report
  console.log("\n================ SUMMARY ================");
  for (const [who, b] of Object.entries(report)) {
    console.log(
      `${who.padEnd(10)}migrated=${b.migrated}  skipped=${b.skipped}  ` +
        `missing=${b.missing.length}  failed=${b.failed.length}`
    );
  }

  const allMissing = [...report.students.missing, ...report.teachers.missing];
  if (allMissing.length) {
    console.log("\nRecords referencing a photo that is NOT on disk (left untouched):");
    for (const m of allMissing) console.log(`  - ${m.label} (${m.id}) -> "${m.fileName}"`);
  }

  const allFailed = [...report.students.failed, ...report.teachers.failed];
  if (allFailed.length) {
    console.log("\nFailures (record and local file left untouched):");
    for (const f of allFailed) console.log(`  - ${f.label} (${f.id}) -> "${f.fileName}": ${f.error}`);
  }

  await mongoose.disconnect();
  process.exit(allFailed.length ? 1 : 0);
})().catch(async (err) => {
  console.error("Migration aborted:", err);
  try {
    await mongoose.disconnect();
  } catch {}
  process.exit(2);
});
