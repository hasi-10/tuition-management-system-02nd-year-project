const express = require("express");
const router = express.Router();

const requireActivePayment = require("../middleware/requireActivePayment");
const { getUnifiedResults, getYearlyPerformance } = require("../controllers/ResultsController");

// Registered before "/student/:studentId" — otherwise Express would treat
// "yearly" as part of that param instead of a distinct sub-route... this
// route is actually "/student/:studentId/yearly" (3 segments), so there's
// no real collision with the 2-segment route below either way, but kept
// in this order for readability (more specific route first).
router.get(
  "/student/:studentId/yearly",
  requireActivePayment((req) => ({ studentId: req.params.studentId })),
  getYearlyPerformance
);

router.get(
  "/student/:studentId",
  requireActivePayment((req) => ({ studentId: req.params.studentId })),
  getUnifiedResults
);

module.exports = router;
