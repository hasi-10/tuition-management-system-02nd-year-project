// Single source of truth for O/L grades vs dynamic A/L batches.
//
// O/L (Grade 6-11) never changes. A/L no longer uses "Grade 12"/"Grade 13" —
// Sri Lankan A/L students belong to a 2-year batch named after the year they
// sit the exam (e.g. "2027 A/L Batch"), so the batch list is generated from
// the current date instead of being hardcoded, and rolls forward on its own
// every year with no code changes.
//
// Mirrors backend/utils/classLevels.js — keep both in sync if this changes.

export const OL_GRADES = ["6", "7", "8", "9", "10", "11"];

export const CLASS_TYPES = ["Theory", "Revision", "Paper Class"];

// previous year (still finishing their A/L) through 3 years ahead
const BATCH_YEARS_BEFORE = 1;
const BATCH_YEARS_AHEAD = 3;

export function getALBatchYears(refDate = new Date()) {
  const year = refDate.getFullYear();
  const years = [];
  for (let y = year - BATCH_YEARS_BEFORE; y <= year + BATCH_YEARS_AHEAD; y++) {
    years.push(y);
  }
  return years;
}

export function getALBatchLabels(refDate = new Date()) {
  return getALBatchYears(refDate).map((y) => `${y} A/L Batch`);
}

export function isALBatch(value) {
  return typeof value === "string" && /A\/L Batch/i.test(value);
}

// pulls the 4-digit year back out of a batch label, e.g. "2027 A/L Batch" -> "2027"
export function batchYearOf(value) {
  if (!isALBatch(value)) return null;
  const match = value.match(/\d{4}/);
  return match ? match[0] : null;
}

// Formats a stored grade value for display as "Grade N" (O/L) or leaves an
// A/L batch label as-is. Tolerant of records saved before this convention
// existed, where an O/L grade may already be the full "Grade N" string
// instead of a bare number — avoids rendering "Grade Grade N".
export function formatGradeLabel(value) {
  if (!value) return value;
  if (isALBatch(value)) return value;

  // Strips any number of existing "Grade " prefixes before adding exactly one.
  //
  // Previously this only checked startsWith("Grade "), which stopped a second
  // prefix being added but left values that were ALREADY stored doubled — real
  // Course rows contain "Grade Grade 8" — rendering as-is. Collapsing here
  // fixes the display everywhere the helper is used without touching the
  // stored data.
  const bare = value.toString().trim().replace(/^(?:Grade\s+)+/i, "");
  return bare ? `Grade ${bare}` : value.toString();
}

// The full class label a student belongs to, combining the grade/batch with
// its class type:
//   "7"                            -> "Grade 7"
//   "2027 A/L Batch" + "Theory"    -> "2027 A/L Batch - Theory"
//   "2027 A/L Batch" + "Revision"  -> "2027 A/L Batch - Revision"
//
// Built on formatGradeLabel so the "Grade Grade 7" double-prefix guard and
// the A/L-batch handling are not reimplemented. O/L courses normally carry
// no classType, in which case the grade alone is returned.
// Every class a teacher teaches, as display labels.
//
// A teacher's classes are stored in two separate places: O/L grades in
// `grades[]` (which real data holds inconsistently — some rows are "Grade 8",
// others a bare "7"), and A/L work in `alBatches[]` as
// { batchYear, classTypes[] }. Reading only `grades[]` is why a profile could
// show a chip that just said "7", and why A/L batches never appeared at all.
//
// formatGradeLabel normalises the O/L side (and its "Grade Grade 8" guard
// handles the already-prefixed rows). Duplicates are collapsed, since the
// same grade can legitimately appear twice in the stored array.
export function teacherClassBadges(teacher) {
  if (!teacher) return [];

  const ol = (teacher.grades || []).filter(Boolean).map((g) => formatGradeLabel(g));

  const al = (teacher.alBatches || []).flatMap((b) =>
    (b.classTypes || []).map((ct) => `${b.batchYear} A/L Batch – ${ct}`)
  );

  return [...new Set([...ol, ...al])];
}

export function formatClassLabel(grade, classType) {
  const base = formatGradeLabel(grade);
  if (!base) return "";
  const type = (classType || "").toString().trim();
  return type ? `${base} - ${type}` : base;
}
