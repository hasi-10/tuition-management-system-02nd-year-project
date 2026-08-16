// Study Materials module — per-course payment gate.
//
// A sibling to middleware/requireActivePayment.js, not a replacement: that
// one answers "does this student have ANY active payment" (used by the
// earlier Monthly Payment Access Control pass — join class, quizzes,
// recordings, results). Study Materials access is explicitly per COURSE
// ("Only students with an ACTIVE monthly payment for that specific
// course"), so this checks one (studentId, courseId) pair via
// getCourseStatusForStudent instead — same underlying derivation
// (paymentAccessService.js), just scoped differently. Same "tell it how
// to find the ids on this request" resolver pattern as the other
// middleware, for the same reason: most routes here have no requireAuth
// yet, so nothing can assume req.user exists.
//
// Usage (resolver may be sync or async — e.g. a /materials/:id/view route
// has to look the material up first to find its courseId):
//   requireActiveCourseAccess(req => ({
//     studentId: req.query.studentId,
//     courseId: req.params.courseId,
//   }))
//   requireActiveCourseAccess(async req => {
//     const material = await StudyMaterial.findById(req.params.id);
//     return { studentId: req.query.studentId, courseId: material?.courseId };
//   })

const { getCourseStatusForStudent } = require("../utils/paymentAccessService");

const COURSE_PAYMENT_EXPIRED_MESSAGE =
  "Your monthly payment for this course has expired. Please renew your payment to continue.";

// The authenticated student's id, or null.
//
// SECURITY: for a student this comes ONLY from the verified JWT — never
// from req.body/query/params. Those are attacker-controlled, and a resolver
// that read `req.query.studentId` would let an expired student pass the id
// of any student with an active payment and walk straight through the gate.
// Teachers/admins are never gated here (see below), so they don't need an id.
function studentIdFromRequest(req) {
  return req.user?.role === "student" ? req.user.id : null;
}

// requireActiveCourseAccess(resolveCourseId, { message })
//
// resolveCourseId(req) returns the courseId the request is trying to reach
// (may be async — e.g. a /:id/view route must look the resource up first to
// discover which course it belongs to), or null when this request isn't
// about a specific course.
function requireActiveCourseAccess(resolveCourseId, { message } = {}) {
  return async function (req, res, next) {
    try {
      // Never applies to admins/teachers — only ever gates a student request.
      if (req.user && req.user.role && req.user.role !== "student") {
        return next();
      }

      const studentId = studentIdFromRequest(req);

      // Not an identified student — nothing this middleware can check.
      // Route-level requireAuth/requireRole decides whether an anonymous
      // caller is allowed at all; this middleware only answers the payment
      // question for a known student.
      if (!studentId) return next();

      // `await` on a plain (non-promise) value resolves immediately, so this
      // works whether resolveCourseId is sync or async.
      const courseId = await resolveCourseId(req);
      if (!courseId) return next();

      const { hasAccess } = await getCourseStatusForStudent(studentId, courseId);

      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          message: message || COURSE_PAYMENT_EXPIRED_MESSAGE,
        });
      }

      next();
    } catch (err) {
      console.log(err);
      res.status(500).json({ success: false, message: err.message });
    }
  };
}

module.exports = requireActiveCourseAccess;
module.exports.COURSE_PAYMENT_EXPIRED_MESSAGE = COURSE_PAYMENT_EXPIRED_MESSAGE;
module.exports.studentIdFromRequest = studentIdFromRequest;
