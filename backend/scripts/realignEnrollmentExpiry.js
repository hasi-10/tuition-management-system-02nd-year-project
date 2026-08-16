/**
 * One-off migration: bring existing Enrollment.activeUntil values onto the
 * authoritative month-end payment rule.
 *
 * Existing rows were written as `approval date + 30 days`, which disagreed
 * with the payment's own expiryDate (last instant of the paid month). Access
 * has always been decided by the payment rule, so this does not change who
 * can access what — it stops the stored enrollment window from contradicting
 * it, which is what teacher/admin roster views and the sweep job read.
 *
 * For each enrollment, the new activeUntil is the LATEST month-end across all
 * that student's approved payments for that course, so a renewed student's
 * window covers the month they most recently paid for.
 *
 * Nothing is deleted and no payment is modified. Safe to re-run.
 *
 *   node scripts/realignEnrollmentExpiry.js          # apply
 *   node scripts/realignEnrollmentExpiry.js --dry    # report only
 */
const dns = require("dns");
dns.setServers(["1.1.1.1", "8.8.8.8"]);
dns.setDefaultResultOrder("ipv4first");

require("dotenv").config();
const mongoose = require("mongoose");
const Enrollment = require("../models/Enrollment/enrollment");
const Payment = require("../models/Payment");
const {
  ACCESS_GRANTING_STATUSES,
  computeExpiryForPayment,
} = require("../utils/paymentAccessService");

const DRY = process.argv.includes("--dry");

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);

  const enrollments = await Enrollment.find();
  console.log(`enrollments: ${enrollments.length}${DRY ? "  (dry run)" : ""}`);

  let changed = 0;
  let unchanged = 0;
  let noPayment = 0;

  for (const enrollment of enrollments) {
    const payments = await Payment.find({
      studentId: enrollment.studentId,
      courseId: enrollment.courseId,
      status: { $in: ACCESS_GRANTING_STATUSES },
    });

    if (!payments.length) {
      noPayment++;
      continue;
    }

    // Latest month-end across every approved payment for this course.
    const expiry = payments
      .map((p) => computeExpiryForPayment(p))
      .filter(Boolean)
      .sort((a, b) => b - a)[0];

    if (!expiry) {
      noPayment++;
      continue;
    }

    const current = enrollment.activeUntil ? new Date(enrollment.activeUntil) : null;
    if (current && Math.abs(current.getTime() - expiry.getTime()) < 1000) {
      unchanged++;
      continue;
    }

    console.log(
      `  ${enrollment._id}  ${current ? current.toISOString().slice(0, 10) : "(none)"} -> ${expiry.toISOString().slice(0, 10)}`
    );

    if (!DRY) {
      // Status is recomputed from the corrected window in the same write, so
      // a row whose real paid period has ended is not left reading "Active".
      await Enrollment.updateOne(
        { _id: enrollment._id },
        { $set: { activeUntil: expiry, status: expiry >= new Date() ? "Active" : "Expired" } }
      );
    }
    changed++;
  }

  console.log(`\nchanged=${changed} unchanged=${unchanged} noApprovedPayment=${noPayment}`);
  await mongoose.disconnect();
})();
