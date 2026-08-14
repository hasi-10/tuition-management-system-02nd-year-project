/**
 * One-off migration: copy Study Material / Student Submission PDFs that
 * still live on this machine's local disk up into Google Drive, and
 * repoint their MongoDB records at the uploaded file.
 *
 * Covers BOTH upload flows — teacher-uploaded study materials and
 * student-uploaded handwritten submissions were written to the same local
 * folder and are both migrated here, through the same shared
 * googleDriveService the live upload routes use.
 *
 * Why this exists: before the Drive migration, an uploaded PDF was written
 * to backend/uploads/materials/ on whichever computer ran the backend,
 * while only its filename went into MongoDB. Since MongoDB is shared but
 * that folder is not, any other computer reading the same record found no
 * file and reported "File missing on server". This script moves the bytes
 * to a location every machine can reach.
 *
 * SAFETY:
 *   - Local files are NEVER deleted. Verify the migration first, then
 *     remove backend/uploads/materials/ by hand once you are satisfied.
 *   - Re-running is safe: records already marked storageProvider "drive"
 *     are skipped, so an interrupted run can simply be run again.
 *   - The DB record is only updated AFTER its upload succeeds, so a failure
 *     mid-run leaves that record untouched and still readable locally.
 *
 * USAGE (from the backend/ folder):
 *   node scripts/migrateMaterialsToDrive.js --dry-run   # report only, no writes
 *   node scripts/migrateMaterialsToDrive.js             # perform the migration
 */

const fs = require("fs");
const path = require("path");
require("dotenv").config();

const mongoose = require("mongoose");

const StudyMaterial = require("../models/StudyMaterial");
const StudentMaterialSubmission = require("../models/StudentMaterialSubmission");
const googleDriveService = require("../services/googleDriveService");

// Same folder both controllers used before the migration.
const FILES_DIR = path.join(__dirname, "..", "uploads", "materials");

const DRY_RUN = process.argv.includes("--dry-run");

// Migrates one collection. `config` describes the three things that differ
// between Study Materials and Student Submissions: which field holds the
// legacy filename, which Drive folder to file it under, and which owner id
// to nest it by.
async function migrateCollection(Model, label, config) {
  // Anything not already on Drive — covers both storageProvider "local" and
  // documents written before the field existed at all (undefined).
  const docs = await Model.find({ storageProvider: { $ne: "drive" } });

  const result = { total: docs.length, migrated: 0, missing: [], failed: [] };
  console.log(`\n=== ${label}: ${docs.length} record(s) not yet on Google Drive ===`);

  for (const doc of docs) {
    const legacyName = doc[config.legacyField];

    // path.basename() guards against a stored value that contains any
    // directory portion — a legacy record can only ever resolve to a file
    // directly inside FILES_DIR, never somewhere else on the disk.
    const localPath = path.join(FILES_DIR, path.basename(String(legacyName || "")));

    if (!legacyName || !fs.existsSync(localPath)) {
      result.missing.push(`${doc._id} (${legacyName || "no filename"})`);
      console.log(`  SKIP  ${doc._id} — no local file at ${localPath}`);
      continue;
    }

    const folderSegments = [config.folder, String(config.ownerId(doc))];
    const originalName = doc.originalFileName || doc.fileName || legacyName;

    if (DRY_RUN) {
      console.log(
        `  WOULD UPLOAD  ${localPath}\n                -> Drive: ${folderSegments.join("/")}/${doc._id}__${googleDriveService.safeFileName(originalName)}`
      );
      result.migrated += 1;
      continue;
    }

    try {
      const buffer = fs.readFileSync(localPath);

      // Exactly the same service call the live upload routes make.
      const uploaded = await googleDriveService.uploadFile({
        buffer,
        originalName,
        mimeType: "application/pdf",
        folderSegments,
        recordId: String(doc._id),
        appProperties: { kind: config.kind, migratedFrom: "local-disk" },
      });

      // Only now is the record repointed — an upload failure above leaves
      // the document exactly as it was.
      doc[config.legacyField] = uploaded.fileId;
      doc.storageProvider = "drive";
      doc.driveFileId = uploaded.fileId;
      doc.storageKey = uploaded.logicalPath;
      doc.storageBucket = uploaded.folderId || "";
      if (!doc.originalFileName) doc.originalFileName = doc.fileName || legacyName;
      if (!doc.mimeType) doc.mimeType = "application/pdf";
      if (!doc.fileSize) doc.fileSize = buffer.length;
      await doc.save();

      result.migrated += 1;
      console.log(`  OK    ${doc._id} -> Drive file ${uploaded.fileId}`);
    } catch (err) {
      result.failed.push(`${doc._id}: ${err.message}`);
      console.log(`  FAIL  ${doc._id} — ${err.message}`);
    }
  }

  return result;
}

async function main() {
  if (!process.env.GOOGLE_DRIVE_REFRESH_TOKEN) {
    console.error(
      "GOOGLE_DRIVE_REFRESH_TOKEN is not set in backend/.env — run: node scripts/getDriveRefreshToken.js"
    );
    process.exit(1);
  }
  if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI is not set in backend/.env.");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log(`Connected to MongoDB. Target: Google Drive${DRY_RUN ? "  (DRY RUN — no changes)" : ""}`);

  if (!fs.existsSync(FILES_DIR)) {
    console.log(`\nNo local uploads folder at ${FILES_DIR} — nothing to migrate.`);
    await mongoose.disconnect();
    return;
  }

  // Teacher-uploaded study materials.
  const materials = await migrateCollection(StudyMaterial, "Study Materials", {
    legacyField: "pdfUrl",
    folder: "Study Materials",
    ownerId: (doc) => doc.teacherId,
    kind: "study-material",
  });

  // Student-uploaded handwritten submissions.
  const submissions = await migrateCollection(StudentMaterialSubmission, "Student Submissions", {
    legacyField: "fileUrl",
    folder: "Student Submissions",
    ownerId: (doc) => doc.studentId,
    kind: "student-submission",
  });

  const summarize = (label, r) => {
    console.log(`\n${label}`);
    console.log(`  ${DRY_RUN ? "would migrate" : "migrated"}: ${r.migrated} / ${r.total}`);
    if (r.missing.length) console.log(`  no local file (left as-is): ${r.missing.length}\n    ${r.missing.join("\n    ")}`);
    if (r.failed.length) console.log(`  failed: ${r.failed.length}\n    ${r.failed.join("\n    ")}`);
  };

  console.log("\n================ SUMMARY ================");
  summarize("Study Materials", materials);
  summarize("Student Submissions", submissions);
  console.log(
    "\nLocal files were NOT deleted. Verify downloads from another computer first,\n" +
      "then remove backend/uploads/materials/ manually."
  );

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("Migration aborted:", err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
