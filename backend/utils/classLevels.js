// Single source of truth for O/L grades vs dynamic A/L batches.
//
// O/L (Grade 6-11) never changes. A/L no longer uses "Grade 12"/"Grade 13" —
// Sri Lankan A/L students belong to a 2-year batch named after the year they
// sit the exam (e.g. "2027 A/L Batch"), so the batch list is generated from
// the current date instead of being hardcoded, and rolls forward on its own
// every year with no code changes.

const OL_GRADES = ["6", "7", "8", "9", "10", "11"];

const CLASS_TYPES = ["Theory", "Revision", "Paper Class"];

// previous year (still finishing their A/L) through 3 years ahead
const BATCH_YEARS_BEFORE = 1;
const BATCH_YEARS_AHEAD = 3;

function getALBatchYears(refDate = new Date()) {
  const year = refDate.getFullYear();
  const years = [];
  for (let y = year - BATCH_YEARS_BEFORE; y <= year + BATCH_YEARS_AHEAD; y++) {
    years.push(y);
  }
  return years;
}

function getALBatchLabels(refDate = new Date()) {
  return getALBatchYears(refDate).map((y) => `${y} A/L Batch`);
}

function isALBatch(value) {
  return typeof value === "string" && /A\/L Batch/i.test(value);
}

// pulls the 4-digit year back out of a batch label, e.g. "2027 A/L Batch" -> "2027"
function batchYearOf(value) {
  if (!isALBatch(value)) return null;
  const match = value.match(/\d{4}/);
  return match ? match[0] : null;
}

module.exports = {
  OL_GRADES,
  CLASS_TYPES,
  getALBatchYears,
  getALBatchLabels,
  isALBatch,
  batchYearOf,
};
