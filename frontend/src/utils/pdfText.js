// Makes a string safe to draw with jsPDF's built-in fonts.
//
// WHY THIS EXISTS
// jsPDF's standard fonts (Helvetica and friends) are single-byte, WinAnsi
// encoded. Anything outside that range — emoji above all — is not dropped,
// it is re-encoded byte by byte and drawn as garbage. An emoji like 🔴 came
// out of the attendance report as "Ø=Ý4", which is exactly the mojibake
// pattern reported.
//
// The Attendance Analytics report put "🔴 At Risk" straight into a table
// cell, so every at-risk row carried that junk. Student names, subjects and
// any other free text could do the same, so this is applied at the export
// boundary rather than only fixing the one known string.
//
// Only characters jsPDF genuinely cannot draw are removed; ordinary Latin
// text, punctuation, accented letters and the en/em dashes already used in
// these documents are all kept.

// Emoji + pictographs + variation selectors + zero-width joiners, plus the
// regional-indicator pairs used for flags.
const UNSUPPORTED = new RegExp(
  "[" +
    "\\u{1F000}-\\u{1FAFF}" + // emoji & pictographs
    "\\u{1F1E6}-\\u{1F1FF}" + // regional indicators (flags)
    "\\u{2600}-\\u{27BF}" +   // misc symbols & dingbats
    "\\u{2B00}-\\u{2BFF}" +   // arrows & geometric shapes
    "\\u{FE00}-\\u{FE0F}" +   // variation selectors
    "\\u{200D}" +             // zero-width joiner
    "]",
  "gu"
);

/**
 * Strips characters jsPDF's standard fonts cannot render and tidies the
 * whitespace they leave behind.
 *
 * Non-strings (numbers from a table cell, null, undefined) are passed
 * through unchanged, so it is safe to map over a whole row.
 */
export function pdfSafe(value) {
  if (typeof value !== "string") return value;
  return value.replace(UNSUPPORTED, "").replace(/\s{2,}/g, " ").trim();
}

/** Applies pdfSafe to every cell of a table body (array of arrays). */
export function pdfSafeRows(rows) {
  return (rows || []).map((row) => (Array.isArray(row) ? row.map(pdfSafe) : pdfSafe(row)));
}

export default pdfSafe;
