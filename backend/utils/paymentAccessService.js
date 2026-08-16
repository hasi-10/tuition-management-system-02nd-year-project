// Monthly Payment Access Control — reusable service.
//
// Reuses the existing Payment model exactly as-is (no second payment
// collection, no duplicated approval logic). "Approved" here means the
// same two statuses the rest of the app already treats as money actually
// received (see DashboardController.js's earned-revenue filters): a card
// payment that auto-completed ("Success") or a bank deposit an admin has
// reviewed and approved ("Approved").
//
// No cron job, no midnight batch flip, no separate "isActive" field
// stored anywhere. Status is always computed live from the current clock
// against a payment's stored expiryDate.

const User = require("../models/User");
const Payment = require("../models/Payment");
const Enrollment = require("../models/Enrollment/enrollment");

const ACCESS_GRANTING_STATUSES = ["Success", "Approved"];

const MONTH_NAME_TO_INDEX = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
};

// "August" + 2026 -> 2026-08-31T23:59:59.999 (local time), the last
// instant of the calendar month a payment covers. Unknown/malformed
// month names fall back to null rather than throwing — callers treat a
// null expiry as "can't confirm this payment is still valid".
function getMonthEndExpiry(paymentMonth, paymentYear) {
  const monthIndex = MONTH_NAME_TO_INDEX[String(paymentMonth || "").trim().toLowerCase()];
  const year = Number(paymentYear);

  if (monthIndex === undefined || !year) return null;

  // Day 0 of the *next* month is the last day of *this* month.
  return new Date(year, monthIndex + 1, 0, 23, 59, 59, 999);
}

// Prefers the value already persisted on the payment (set once, at
// approval time — see models/Payment.js). Falls back to recomputing it
// from paymentMonth/paymentYear for any payment approved before this
// feature existed, so already-approved payments keep working unchanged
// instead of suddenly reading as expired.
function computeExpiryForPayment(payment) {
  if (payment.expiryDate) return new Date(payment.expiryDate);
  return getMonthEndExpiry(payment.paymentMonth, payment.paymentYear);
}

// ---- Monthly Payment Status Indicator ----
// The single source of truth for the 4-state status shown across
// Student/Teacher/Admin: derived purely from payment.status + expiryDate
// + the current date — nothing else, and nothing new is stored for it.
//   Approved/Success + now <= expiry  -> "Active"
//   Approved/Success + now >  expiry  -> "Expired"
//   Pending                            -> "Pending Verification"
//   Rejected                           -> "Rejected"
function derivePaymentStatus(payment, now = new Date()) {
  if (payment.status === "Pending") return "Pending Verification";
  if (payment.status === "Rejected") return "Rejected";
  if (ACCESS_GRANTING_STATUSES.includes(payment.status)) {
    const expiryDate = computeExpiryForPayment(payment);
    return expiryDate && expiryDate >= now ? "Active" : "Expired";
  }
  return "Expired";
}

const STATUS_MESSAGES = {
  Active: "",
  "Pending Verification": "Your payment is awaiting admin approval.",
  Expired:
    "Your monthly payment has expired. Please renew your payment to continue accessing classes, quizzes, recordings, study materials, attendance, and results.",
  Rejected: "Your last payment was rejected. Please submit a new payment.",
};

// A student can have several payment records (one per subject/course).
// The single overall status shown on their dashboard picks the most
// favorable, most current signal: any currently-active payment wins
// outright; otherwise a payment still awaiting review; otherwise the most
// recently expired one (for a concrete "expired on" date); otherwise a
// rejected one; a student with literally no payment history yet reads as
// Expired (there's no separate "unpaid"/"new" badge in this spec).
function summarizeStatusForPayments(payments, now = new Date()) {
  if (!payments || payments.length === 0) {
    return { status: "Expired", payment: null, expiryDate: null };
  }

  const derived = payments.map((payment) => ({
    payment,
    status: derivePaymentStatus(payment, now),
    expiryDate: computeExpiryForPayment(payment),
  }));

  const active = derived.find((d) => d.status === "Active");
  if (active) return active;

  const pending = derived.find((d) => d.status === "Pending Verification");
  if (pending) return pending;

  const mostRecentlyExpired = derived
    .filter((d) => d.status === "Expired")
    .sort((a, b) => (b.expiryDate?.getTime() || 0) - (a.expiryDate?.getTime() || 0))[0];
  if (mostRecentlyExpired) return mostRecentlyExpired;

  const rejected = derived.find((d) => d.status === "Rejected");
  if (rejected) return rejected;

  return { status: "Expired", payment: null, expiryDate: null };
}

async function resolveStudentId({ studentId, email } = {}) {
  if (studentId) return studentId;
  if (email) {
    const user = await User.findOne({ email });
    return user ? user._id.toString() : null;
  }
  return null;
}

// getStudentPaymentStatus({ studentId, email }) — exactly one of
// studentId/email required (email resolved to a studentId first).
//
// Returns { status, hasAccess, payment, expiryDate, message }, the one
// shared shape every surface (Student widget, Teacher/Admin badges,
// requireActivePayment) reads from — nothing re-derives this differently.
async function getStudentPaymentStatus(identity = {}) {
  const resolvedStudentId = await resolveStudentId(identity);

  if (!resolvedStudentId) {
    return {
      status: "Expired",
      hasAccess: false,
      payment: null,
      expiryDate: null,
      message: identity.email ? "Student account not found." : "Student could not be identified for this request.",
    };
  }

  const payments = await Payment.find({ studentId: resolvedStudentId }).sort({ createdAt: -1 });
  const summary = summarizeStatusForPayments(payments);

  return {
    status: summary.status,
    hasAccess: summary.status === "Active",
    payment: summary.payment,
    expiryDate: summary.expiryDate,
    message: STATUS_MESSAGES[summary.status],
  };
}

// ---- Per-course status (the real source of truth) ----
// The payment system is per class/course, not per student: a student can
// be Active on one subject and Expired or Pending on another, so a single
// student-wide status (getStudentPaymentStatus above) is only ever a
// summary/rollup — this is what My Courses and the Dashboard's Payment
// Summary are actually built on. Reuses the exact same
// derivePaymentStatus/summarizeStatusForPayments as every other surface,
// just grouped by courseId instead of collapsed across all of a
// student's courses.
//
// Returns one entry per course the student has ever made a payment for
// (Active/Expired/Pending Verification/Rejected all included — a course
// stuck on Pending or Rejected never got an Enrollment row created, so it
// would otherwise be invisible if this only looked at Enrollment):
//   { courseId, enrollmentId, subject, grade, classType, teacherName,
//     status, hasAccess, expiryDate, message }
async function getCourseStatusesForStudent(studentId) {
  const payments = await Payment.find({ studentId }).sort({ createdAt: -1 });
  if (!payments.length) return [];

  const courseIds = [...new Set(payments.map((p) => p.courseId.toString()))];
  const enrollments = await Enrollment.find({ studentId, courseId: { $in: courseIds } });
  const enrollmentByCourse = {};
  enrollments.forEach((e) => {
    enrollmentByCourse[e.courseId.toString()] = e;
  });

  const byCourse = {};
  payments.forEach((payment) => {
    const key = payment.courseId.toString();
    (byCourse[key] = byCourse[key] || []).push(payment);
  });

  return Object.keys(byCourse).map((courseId) => {
    const summary = summarizeStatusForPayments(byCourse[courseId]);
    const p = summary.payment;
    const enrollment = enrollmentByCourse[courseId];
    return {
      courseId,
      enrollmentId: enrollment ? enrollment._id.toString() : null,
      subject: p?.subject,
      grade: p?.grade,
      classType: p?.classType || null,
      teacherName: p?.teacherName,
      status: summary.status,
      hasAccess: summary.status === "Active",
      expiryDate: summary.expiryDate,
      message: STATUS_MESSAGES[summary.status],
    };
  });
}

// Single-course lookup — for gating one specific action against one
// specific course (Study Materials: view/download/request-printed-copy),
// where fetching every course via getCourseStatusesForStudent above would
// be wasted work. Same derivation, just scoped by the query itself.
// A student with no payment at all for this course reads as "Expired"
// (never granted access), matching summarizeStatusForPayments' own
// empty-array fallback.
async function getCourseStatusForStudent(studentId, courseId) {
  const payments = await Payment.find({ studentId, courseId }).sort({ createdAt: -1 });
  const summary = summarizeStatusForPayments(payments);
  return {
    status: summary.status,
    hasAccess: summary.status === "Active",
    expiryDate: summary.expiryDate,
    message: STATUS_MESSAGES[summary.status],
  };
}

// The set of courseIds this student can currently access, as strings.
//
// One query, one derivation — the same month-end rule as every other
// surface. Used wherever a LIST has to be filtered down to paid courses
// (Student Timetable, My Courses, the student's enrolled-course list)
// rather than a single course being gated, so those callers never
// re-implement the rule or fall back to Enrollment.status.
async function getActiveCourseIdSet(studentId) {
  const statuses = await getCourseStatusesForStudent(studentId);
  return new Set(statuses.filter((s) => s.hasAccess).map((s) => String(s.courseId)));
}

// Bulk variant for list views (Admin Students, Teacher Students, Admin
// Dashboard summary counts) — one query for every payment ever made,
// grouped by student in memory, instead of one query per student.
// Returns { [studentId]: { status, hasAccess, expiryDate } } for every
// student who has at least one payment record; a student missing from
// this map has never made one (treat the same as "Expired").
async function getPaymentStatusMap() {
  const payments = await Payment.find({});
  const byStudent = {};
  payments.forEach((payment) => {
    const key = payment.studentId.toString();
    (byStudent[key] = byStudent[key] || []).push(payment);
  });

  const map = {};
  Object.keys(byStudent).forEach((studentId) => {
    const summary = summarizeStatusForPayments(byStudent[studentId]);
    map[studentId] = {
      status: summary.status,
      hasAccess: summary.status === "Active",
      expiryDate: summary.expiryDate,
    };
  });
  return map;
}

// checkStudentPaymentAccess({ studentId, email })
// Kept for every existing caller (requireActivePayment, built in the
// prior Monthly Payment Access Control pass) — now a thin wrapper around
// getStudentPaymentStatus so there is exactly one place the determination
// actually happens. Same external shape/behavior as before: hasAccess is
// true only for "Active"; message is "" when active, otherwise the
// status-appropriate explanation (a Pending payment now reads "awaiting
// admin approval" instead of the generic "expired" wording, which is
// strictly more accurate — not a behavior regression, since either way
// access is correctly denied).
async function checkStudentPaymentAccess(identity = {}) {
  const result = await getStudentPaymentStatus(identity);
  return {
    hasAccess: result.hasAccess,
    payment: result.payment,
    expiryDate: result.expiryDate,
    message: result.hasAccess ? "" : result.message,
  };
}

module.exports = {
  ACCESS_GRANTING_STATUSES,
  getMonthEndExpiry,
  computeExpiryForPayment,
  derivePaymentStatus,
  summarizeStatusForPayments,
  getStudentPaymentStatus,
  getCourseStatusesForStudent,
  getCourseStatusForStudent,
  getActiveCourseIdSet,
  getPaymentStatusMap,
  checkStudentPaymentAccess,
};
