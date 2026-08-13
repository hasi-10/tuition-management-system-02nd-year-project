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
  "Your monthly payment for this course has expired. Please renew your payment to access study materials.";

function requireActiveCourseAccess(resolveIdentity) {
  return async function (req, res, next) {
    try {
      // Never applies to admins/teachers — only ever gates a student request.
      if (req.user && req.user.role && req.user.role !== "student") {
        return next();
      }

      // `await` on a plain (non-promise) return value resolves immediately,
      // so this works whether resolveIdentity is sync or async.
      const identity = await resolveIdentity(req);
      if (!identity || !identity.studentId || !identity.courseId) {
        // Nothing to check on this request — pass through rather than
        // fail-closed on a wiring gap (same convention as requireActivePayment).
        return next();
      }

      const { hasAccess } = await getCourseStatusForStudent(identity.studentId, identity.courseId);

      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          message: COURSE_PAYMENT_EXPIRED_MESSAGE,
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
