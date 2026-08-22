require("dotenv").config();
const fs = require("fs");
const mongoose = require("mongoose");

const googleDriveService = require("../services/googleDriveService");
const driveStorage = require("../utils/driveStorage");
const { findLocal, mimeFromName } = require("../utils/fileResolver");

// One migration engine for every remaining category (Phases 2, 3, 4, 6, 8).
// Each category is a declarative entry in CATEGORIES below; the safety
// sequence is implemented once, here, so no phase can accidentally skip a step.
//
// SAFETY SEQUENCE, per record:
//   1. find the record                      (the query below)
//   2. confirm the source file exists       findLocal()
//   3. upload to Drive                      driveStorage.storeFile()
//   4. confirm a valid file id came back    storeFile throws otherwise
//   5. verify the Drive file exists         fileExists(), again, explicitly
//   6. verify the app can retrieve it       fileResolver.readFile() + byte compare
//   7. update MongoDB                       updateOne($set) on the metadata field only
//   8. verify the MongoDB update            re-read and assert
//   9. keep the local file                  nothing is ever unlinked
//
// A record already carrying storageProvider "drive" + a driveFileId is treated
// as migrated and is SKIPPED, never re-uploaded — no duplicate Drive files.
// A record whose local file is missing is REPORTED and left completely alone.
// Any failure leaves that record untouched and the run continues.
//
// Usage:
//   node scripts/migrateToDrive.js <category> [--dry-run] [--limit N]
//   node scripts/migrateToDrive.js --list

const CATEGORIES = {
  "payment-slips": {
    phase: 2,
    model: () => require("../models/Payment"),
    legacyField: "slipImage",
    metaField: "slipFile",
    folder: "paymentSlips",
    kind: "payment-slip",
    ownerIdOf: (d) => d.studentId,
    label: (d) => `${d.email || d.studentId} ${d.paymentMonth || ""} ${d.paymentYear || ""}`.trim(),
    select: { slipImage: 1, slipFile: 1, studentId: 1, email: 1, paymentMonth: 1, paymentYear: 1 },
  },

  "material-covers": {
    phase: 3,
    model: () => require("../models/StudyMaterial"),
    legacyField: "coverImage",
    metaField: "coverImageFile",
    folder: "studyMaterialCovers",
    kind: "study-material-cover",
    ownerIdOf: (d) => d.teacherId || d._id,
    label: (d) => `${d.lessonTitle || d.title || d._id}`,
    select: { coverImage: 1, coverImageFile: 1, teacherId: 1, lessonTitle: 1, title: 1 },
  },

  "request-attachments": {
    phase: 4,
    model: () => require("../models/TeacherRequest"),
    legacyField: "attachment",
    metaField: "attachmentFile",
    folder: "teacherRequests",
    kind: "teacher-request-attachment",
    // A request may come from a teacher OR a student, so the owner is
    // whichever sender field the record actually carries.
    ownerIdOf: (d) => d.teacherId || d.studentId || d._id,
    label: (d) => `${d.title || d.requestType || d._id}`,
    select: { attachment: 1, attachmentFile: 1, teacherId: 1, studentId: 1, title: 1, requestType: 1 },
  },

  // The two categories below predate the nested-metadata convention: they keep
  // storageProvider/driveFileId as TOP-LEVEL fields on the document. topLevel
  // tells the engine to write that shape instead of a nested block, so their
  // existing readers (which check material.storageProvider directly) keep
  // working untouched.
  "written-answers": {
    phase: 6,
    model: () => require("../models/StudentMaterialSubmission"),
    topLevel: true,
    legacyField: "fileUrl",
    folder: "writtenAnswers",
    kind: "written-answer",
    ownerIdOf: (d) => d.studentId || d._id,
    label: (d) => `${d.studentName || d.studentId} — ${d.fileName || d.fileUrl}`,
    select: {
      fileUrl: 1, fileName: 1, storageProvider: 1, driveFileId: 1,
      studentId: 1, studentName: 1, originalFileName: 1, mimeType: 1, fileSize: 1,
    },
  },

  // Student-sent requests live in the SAME collection as teacher-sent ones,
  // separated by senderRole. `extraQuery` narrows the migration to students
  // only, so running this can never touch a teacher's request.
  "student-request-attachments": {
    phase: "student-requests",
    model: () => require("../models/TeacherRequest"),
    extraQuery: { senderRole: "student" },
    legacyField: "attachment",
    metaField: "attachmentFile",
    folder: "studentRequests",
    kind: "student-request-attachment",
    ownerIdOf: (d) => d.studentId || d._id,
    label: (d) => `${d.studentName || d.studentId} — ${d.title || d.requestType || d._id}`,
    select: {
      attachment: 1, attachmentFile: 1, studentId: 1, studentName: 1,
      title: 1, requestType: 1, senderRole: 1,
    },
  },

  "material-pdfs": {
    phase: 8,
    model: () => require("../models/StudyMaterial"),
    topLevel: true,
    legacyField: "pdfUrl",
    folder: "studyMaterialPdfs",
    kind: "study-material-pdf",
    ownerIdOf: (d) => d.teacherId || d._id,
    label: (d) => `${d.lessonTitle || d._id}`,
    select: {
      pdfUrl: 1, fileName: 1, storageProvider: 1, driveFileId: 1,
      teacherId: 1, lessonTitle: 1, originalFileName: 1, mimeType: 1, fileSize: 1,
    },
  },
};

const args = process.argv.slice(2);
if (args.includes("--list")) {
  console.log("categories:", Object.keys(CATEGORIES).join(", "));
  process.exit(0);
}

const CATEGORY = args.find((a) => !a.startsWith("--"));
const DRY_RUN = args.includes("--dry-run");
const limitIdx = args.indexOf("--limit");
const LIMIT = limitIdx > -1 ? Number(args[limitIdx + 1]) || 0 : 0;

const cfg = CATEGORIES[CATEGORY];
if (!cfg) {
  console.error(`Unknown category "${CATEGORY}". Known: ${Object.keys(CATEGORIES).join(", ")}`);
  process.exit(2);
}

const report = { found: 0, alreadyOnDrive: 0, migrated: 0, missing: [], failed: [], noFile: 0 };

async function migrateOne(doc, Model) {
  const label = cfg.label(doc);
  const localName = doc[cfg.legacyField];
  // Either shape: a nested metadata block, or top-level storage fields.
  const meta = cfg.topLevel ? doc : doc[cfg.metaField];

  // ---- already migrated? never duplicate ----
  if (driveStorage.alreadyOnDrive(meta)) {
    report.alreadyOnDrive += 1;
    console.log(`  skip     ${label} — already on Drive (${meta.driveFileId})`);
    return;
  }

  if (!localName) {
    report.noFile += 1;
    return;
  }

  // ---- 2. confirm the source file exists ----
  const localPath = findLocal(localName);
  if (!localPath) {
    report.missing.push({ id: String(doc._id), label, fileName: localName });
    console.log(`  MISSING  ${label} — "${localName}" is not on disk`);
    return;
  }

  const buffer = fs.readFileSync(localPath);
  const mimeType = mimeFromName(localName);

  if (DRY_RUN) {
    report.migrated += 1;
    console.log(`  would    ${label} — ${localName} (${buffer.length} bytes, ${mimeType})`);
    return;
  }

  try {
    // ---- 3 + 4. upload, and get a verified file id back ----
    const stored = await driveStorage.storeFile({
      buffer,
      originalName: localName,
      mimeType,
      folder: cfg.folder,
      ownerId: cfg.ownerIdOf(doc),
      recordId: doc._id,
      kind: cfg.kind,
    });

    // ---- 5. verify the Drive file exists (independent second check) ----
    if (!(await googleDriveService.fileExists(stored.fileId))) {
      throw new Error(`Drive file ${stored.fileId} could not be confirmed`);
    }

    // ---- 6. verify the APPLICATION can retrieve it, byte for byte ----
    const fileResolver = require("../utils/fileResolver");
    const readBack = await fileResolver.readFile({
      provider: "drive",
      driveFileId: stored.fileId,
      fileName: stored.fileName,
      mimeType: stored.meta.mimeType,
    });
    if (!readBack.buffer || readBack.buffer.length !== buffer.length) {
      throw new Error(
        `retrieved ${readBack.buffer?.length ?? 0} bytes but the local file is ${buffer.length}`
      );
    }
    if (!readBack.buffer.equals(buffer)) {
      throw new Error("retrieved bytes differ from the local file");
    }

    // ---- 7. update MongoDB ----
    // updateOne, not save(): save() revalidates the whole document and some
    // legacy records are missing unrelated required fields.
    //
    // For the nested shape the legacy filename field is left completely
    // untouched, so the local file remains a valid fallback. For the top-level
    // shape the record's own readers use storageProvider to decide, and
    // fileUrl/pdfUrl doubles as the id pointer once on Drive — so it is
    // repointed, exactly as a fresh Drive upload would leave it. The local file
    // is still never touched, and its original name is preserved in
    // originalFileName / localFileName for reference.
    const update = cfg.topLevel
      ? {
          $set: {
            storageProvider: "drive",
            driveFileId: stored.fileId,
            storageKey: `${cfg.folder}/${stored.fileName}`,
            mimeType: stored.meta.mimeType,
            fileSize: stored.meta.fileSize,
            [cfg.legacyField]: stored.fileId,
            // Keeps the original local filename recoverable after the legacy
            // pointer above is repointed at the Drive id.
            localFileName: localName,
          },
        }
      : { $set: { [cfg.metaField]: stored.meta } };

    await Model.updateOne({ _id: doc._id }, update);

    // ---- 8. verify the MongoDB update ----
    const after = await Model.findById(doc._id).lean();
    const savedMeta = cfg.topLevel ? after : after?.[cfg.metaField];
    if (savedMeta?.driveFileId !== stored.fileId || savedMeta?.storageProvider !== "drive") {
      throw new Error("MongoDB did not persist the Drive reference");
    }
    if (!cfg.topLevel && after?.[cfg.legacyField] !== localName) {
      throw new Error("the legacy filename field was unexpectedly modified");
    }
    if (cfg.topLevel && after?.localFileName !== localName) {
      throw new Error("the original local filename was not preserved");
    }

    // ---- 9. the local file is untouched; nothing is unlinked anywhere ----
    report.migrated += 1;
    console.log(`  ok       ${label} — ${localName} -> Drive ${stored.fileId}`);
  } catch (err) {
    report.failed.push({ id: String(doc._id), label, fileName: localName, error: err.message });
    console.log(`  FAILED   ${label} — ${localName}: ${err.message}`);
  }
}

(async () => {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not set.");
  await mongoose.connect(process.env.MONGODB_URI);

  const Model = cfg.model();
  console.log(
    `${DRY_RUN ? "DRY RUN — nothing will be written" : "MIGRATING"}  ` +
      `phase ${cfg.phase}: ${CATEGORY}\n`
  );

  let docs = await Model.find({
    [cfg.legacyField]: { $nin: ["", null] },
    ...(cfg.extraQuery || {}),
  })
    .select(cfg.select)
    .lean();
  if (LIMIT) docs = docs.slice(0, LIMIT);
  report.found = docs.length;

  console.log(`Records with a ${cfg.legacyField}: ${docs.length}`);
  for (const doc of docs) await migrateOne(doc, Model);

  console.log("\n================ SUMMARY ================");
  console.log(`category            : ${CATEGORY} (phase ${cfg.phase})`);
  console.log(`records found       : ${report.found}`);
  console.log(`already on Drive    : ${report.alreadyOnDrive}`);
  console.log(`migrated            : ${report.migrated}`);
  console.log(`missing source file : ${report.missing.length}`);
  console.log(`failed              : ${report.failed.length}`);

  if (report.missing.length) {
    console.log("\nMISSING source files (record left untouched, nothing invented):");
    report.missing.forEach((m) => console.log(`  - ${m.label} (${m.id}) -> "${m.fileName}"`));
  }
  if (report.failed.length) {
    console.log("\nFAILED (record and local file left untouched):");
    report.failed.forEach((f) => console.log(`  - ${f.label} (${f.id}) -> "${f.fileName}": ${f.error}`));
  }

  await mongoose.disconnect();
  process.exit(report.failed.length ? 1 : 0);
})().catch(async (err) => {
  console.error("Migration aborted:", err);
  try { await mongoose.disconnect(); } catch {}
  process.exit(2);
});
