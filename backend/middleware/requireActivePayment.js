// Reusable middleware — Monthly Payment Access Control.
//
// Protects student-only learning-resource routes behind
// checkStudentPaymentAccess (utils/paymentAccessService.js) so no
// controller has to re-implement this check itself. Admin and teacher
// routes never use this middleware at all, so their access is
// completely unaffected regardless of any student's payment state.
//
// Most routes in this codebase have no auth middleware at all yet (see
// middleware/auth.js's own note: everything except the three dashboard
// routes just trusts whatever id/email is in the URL or body). Retrofitting
// real JWT auth onto every one of those routes is out of scope here and
// would risk breaking pages that still call some endpoints with plain
// axios (no Authorization header) — so this middleware follows the same
// existing convention instead: it's told *how* to find the student's
// identity on a given route via a small resolver function, rather than
// requiring req.user to exist everywhere.
//
// Usage:
//   requireActivePayment()                          // uses req.user.id (route already has requireAuth)
//   requireActivePayment(req => ({ studentId: req.body.studentId }))
//   requireActivePayment(req => ({ email: req.params.email }))
//
// A resolver that returns null/undefined (identity not present on this
// request) is treated as "nothing to check" and the request passes
// through — a wiring gap here should never turn into new student-facing
// 403s on an unrelated bug; it just means this particular call site isn't
// actually protected yet.

const { checkStudentPaymentAccess } = require("../utils/paymentAccessService");

const defaultResolver = (req) => (req.user?.id ? { studentId: req.user.id } : null);

function requireActivePayment(resolveIdentity = defaultResolver) {
  return async function (req, res, next) {
    try {
      // Never applies to admins/teachers — only ever gates a request that
      // is (or resolves to) a student.
      if (req.user && req.user.role && req.user.role !== "student") {
        return next();
      }

      const identity = resolveIdentity(req);

      if (!identity || (!identity.studentId && !identity.email)) {
        return next();
      }

      const { hasAccess, message } = await checkStudentPaymentAccess(identity);

      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          message: message || "Your monthly payment has expired. Please renew your payment.",
        });
      }

      next();
    } catch (err) {
      console.log(err);
      res.status(500).json({ success: false, message: err.message });
    }
  };
}

module.exports = requireActivePayment;
