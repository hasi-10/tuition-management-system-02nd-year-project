// One-time migration: convert existing "Grade 12"/"Grade 13"/"12"/"13" values
// to a real A/L Batch label + a default classType, across every collection
// that independently stores its own grade field.
//
// This script is NOT run automatically anywhere — review the dry-run output
// first, then run for real:
//
//   node backend/scripts/migrateALBatches.js            (dry run, no writes)
//   node backend/scripts/migrateALBatches.js --apply     (writes changes)
//
// Grade 12 and Grade 13 are both mapped to the CURRENT year's A/L batch by
// default, since the pre-refactor data had no way to distinguish which batch
// a "Grade 12" or "Grade 13" record actually belonged to. Review the batch
// years assigned afterwards via the admin UI and correct any that are wrong
// — this script only guarantees the data becomes valid/usable, not that the
// batch year is historically accurate for every record.

require("dotenv").config();
const mongoose = require("mongoose");

const { getALBatchLabels } = require("../utils/classLevels");

const Course = require("../models/Course/course");
const Class = require("../models/Class/class");
const Quiz = require("../models/Quiz");
const Payment = require("../models/Payment");
const PaymentSlip = require("../models/PaymentSlip");
const Submission = require("../models/Submission");
const StudentProfile = require("../models/StudentProfile");
const Teacher = require("../models/Teacher/teacher");
const User = require("../models/User");

const DEFAULT_CLASS_TYPE = "Theory";
const OLD_AL_VALUES = ["12", "13", "Grade 12", "Grade 13"];

// current year's batch, e.g. "2027 A/L Batch"
const DEFAULT_BATCH_LABEL = getALBatchLabels()[1]; // index 1 = current year (list starts at year-1)

const APPLY = process.argv.includes("--apply");

const isOldALValue = (value) =>
  typeof value === "string" && OLD_AL_VALUES.includes(value.trim());

async function migrateSimpleGradeModel(Model, label) {
  const docs = await Model.find({ grade: { $in: OLD_AL_VALUES } });
  console.log(`${label}: found ${docs.length} record(s) with old A/L grade values`);

  for (const doc of docs) {
    console.log(
      `  - ${doc._id}: grade "${doc.grade}" -> "${DEFAULT_BATCH_LABEL}", classType -> "${DEFAULT_CLASS_TYPE}"`
    );
    if (APPLY) {
      doc.grade = DEFAULT_BATCH_LABEL;
      doc.classType = DEFAULT_CLASS_TYPE;
      await doc.save();
    }
  }
}

async function migrateTeacherGrades() {
  const teachers = await Teacher.find({ grades: { $in: OLD_AL_VALUES } });
  console.log(`Teacher: found ${teachers.length} teacher(s) with old A/L grade values in grades[]`);

  for (const teacher of teachers) {
    const staleGrades = teacher.grades.filter(isOldALValue);
    if (staleGrades.length === 0) continue;

    console.log(
      `  - ${teacher._id} (${teacher.name}): removing ${JSON.stringify(staleGrades)} from grades[], adding alBatches entry for ${DEFAULT_BATCH_LABEL}`
    );

    if (APPLY) {
      teacher.grades = teacher.grades.filter((g) => !isOldALValue(g));

      const batchYear = DEFAULT_BATCH_LABEL.match(/\d{4}/)[0];
      const existing = (teacher.alBatches || []).find((b) => b.batchYear === batchYear);
      if (existing) {
        if (!existing.classTypes.includes(DEFAULT_CLASS_TYPE)) {
          existing.classTypes.push(DEFAULT_CLASS_TYPE);
        }
      } else {
        teacher.alBatches = teacher.alBatches || [];
        teacher.alBatches.push({ batchYear, classTypes: [DEFAULT_CLASS_TYPE] });
      }

      await teacher.save();
    }

    // also migrate this teacher's schedule[] entries in the same pass
    const staleSchedule = teacher.schedule.filter((s) => isOldALValue(s.grade));
    if (staleSchedule.length > 0) {
      console.log(`    also updating ${staleSchedule.length} schedule entr${staleSchedule.length === 1 ? "y" : "ies"}`);
      if (APPLY) {
        teacher.schedule.forEach((s) => {
          if (isOldALValue(s.grade)) {
            s.grade = DEFAULT_BATCH_LABEL;
            s.classType = DEFAULT_CLASS_TYPE;
          }
        });
        await teacher.save();
      }
    }
  }
}

async function migrateUserGrades() {
  const users = await User.find({ grades: { $in: OLD_AL_VALUES } });
  console.log(`User: found ${users.length} user(s) with old A/L grade values in grades[]`);

  for (const user of users) {
    const staleGrades = user.grades.filter(isOldALValue);
    if (staleGrades.length === 0) continue;

    console.log(`  - ${user._id} (${user.email}): removing ${JSON.stringify(staleGrades)} from grades[]`);

    if (APPLY) {
      user.grades = user.grades.filter((g) => !isOldALValue(g));
      // User.grades has no room for a batch+classType structure (unlike
      // Teacher.alBatches) — the Teacher profile is the source of truth for
      // A/L assignment, this just keeps the account-level list from showing
      // a stale "12"/"13" entry.
      await user.save();
    }
  }
}

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log(`Connected. Mode: ${APPLY ? "APPLY (writing changes)" : "DRY RUN (no writes)"}`);
  console.log(`Default A/L batch for migrated records: ${DEFAULT_BATCH_LABEL}\n`);

  await migrateSimpleGradeModel(Course, "Course");
  await migrateSimpleGradeModel(Class, "Class");
  await migrateSimpleGradeModel(Quiz, "Quiz");
  await migrateSimpleGradeModel(Payment, "Payment");
  await migrateSimpleGradeModel(PaymentSlip, "PaymentSlip");
  await migrateSimpleGradeModel(Submission, "Submission");
  await migrateSimpleGradeModel(StudentProfile, "StudentProfile");
  await migrateTeacherGrades();
  await migrateUserGrades();

  console.log(APPLY ? "\nDone — changes were written." : "\nDry run complete — re-run with --apply to write these changes.");
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
