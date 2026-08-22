require("dotenv").config();
const mongoose = require("mongoose");

const StudentProfile = require("../models/StudentProfile");
const User = require("../models/User");

// Repairs StudentProfile documents that have no `userId`.
//
// WHY THIS MATTERS
// Notification preferences live on StudentProfile, but a notification is
// addressed by User id — so enforcement has to join the two on `userId`. A
// profile missing that link could never be matched, which meant the student's
// Settings page saved their choices (that path keys on email) while every
// notification and email was still sent to them.
//
// utils/notificationPreferences.js now falls back to matching on email, so the
// bug is already fixed without this script. This closes it properly at the data
// level so the join is direct rather than going through an email lookup.
//
// SAFETY:
//   * only ever SETS a missing userId — never overwrites an existing one
//   * only links when exactly ONE User matches the profile's email
//   * a profile with no matching User is reported, never guessed at or deleted
//   * nothing else on the document is touched
//
// Usage:
//   node scripts/backfillStudentProfileUserIds.js --dry-run
//   node scripts/backfillStudentProfileUserIds.js

const DRY_RUN = process.argv.includes("--dry-run");

(async () => {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is not set.");
  await mongoose.connect(process.env.MONGODB_URI);
  console.log(DRY_RUN ? "DRY RUN — nothing will be written\n" : "BACKFILLING StudentProfile.userId\n");

  const orphans = await StudentProfile.find({
    $or: [{ userId: { $exists: false } }, { userId: null }],
  })
    .select({ fullName: 1, email: 1 })
    .lean();

  console.log(`Profiles with no userId: ${orphans.length}`);

  let linked = 0;
  const noAccount = [];
  const ambiguous = [];

  for (const p of orphans) {
    const label = `${p.fullName || "(no name)"} <${p.email}>`;

    if (!p.email) {
      noAccount.push({ id: String(p._id), label, reason: "profile has no email either" });
      continue;
    }

    const users = await User.find({ email: p.email }).select({ _id: 1, role: 1 }).lean();

    if (users.length === 0) {
      // No account — this profile belongs to nobody who can log in, so there
      // is nothing to link it to. Left completely untouched.
      noAccount.push({ id: String(p._id), label, reason: "no User account with this email" });
      continue;
    }
    if (users.length > 1) {
      // Two accounts share the email. Guessing which one owns the profile
      // could attach a student's settings to the wrong person, so this is
      // reported for a human instead.
      ambiguous.push({ id: String(p._id), label, reason: `${users.length} User accounts share this email` });
      continue;
    }

    if (DRY_RUN) {
      linked += 1;
      console.log(`  would link  ${label} -> User ${users[0]._id}`);
      continue;
    }

    await StudentProfile.updateOne({ _id: p._id }, { $set: { userId: users[0]._id } });

    const after = await StudentProfile.findById(p._id).select({ userId: 1 }).lean();
    if (String(after?.userId) !== String(users[0]._id)) {
      console.log(`  FAILED      ${label} — the update did not persist`);
      continue;
    }

    linked += 1;
    console.log(`  linked      ${label} -> User ${users[0]._id}`);
  }

  console.log("\n================ SUMMARY ================");
  console.log(`profiles missing userId : ${orphans.length}`);
  console.log(`linked                  : ${linked}`);
  console.log(`no User account         : ${noAccount.length}`);
  console.log(`ambiguous (not touched) : ${ambiguous.length}`);

  if (noAccount.length) {
    console.log("\nNo account to link to (left untouched — these students cannot receive notifications at all):");
    noAccount.forEach((x) => console.log(`  - ${x.label} (${x.id}) — ${x.reason}`));
  }
  if (ambiguous.length) {
    console.log("\nAmbiguous, needs a human decision (left untouched):");
    ambiguous.forEach((x) => console.log(`  - ${x.label} (${x.id}) — ${x.reason}`));
  }

  await mongoose.disconnect();
})().catch(async (err) => {
  console.error("Backfill aborted:", err);
  try { await mongoose.disconnect(); } catch {}
  process.exit(1);
});
