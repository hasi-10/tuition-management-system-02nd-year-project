import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatGradeLabel as gradeLabel } from "./classLevels";

// The monthly payment document, shared by the Teacher Payments page and the
// Admin Payments page so both produce exactly the same file.
//
// Generated in the browser with the jsPDF/autoTable pair already used
// elsewhere in this project (MarksPerformanceDashboard, TeacherAttendance).
// There is deliberately no backend document service: a monthly payment
// document is not a stored file, it is derived on demand from Payment records
// the page has already loaded, so nothing needs to be generated or streamed
// server-side.
//
// This module was extracted from the working Teacher implementation rather
// than rewritten, so the Teacher output is unchanged.

const COLORS = {
  navy: [0, 24, 69],
  orange: [255, 146, 4],
  muted: [110, 120, 140],
  zebra: [246, 248, 251],
};

// Real Payment.status is Pending/Success/Approved/Rejected. Both payment pages
// show the simpler Paid/Pending/Unpaid split, so the document does too.
export function displayPaymentStatus(status) {
  if (status === "Success" || status === "Approved") return "Paid";
  if (status === "Rejected") return "Unpaid";
  return status === "Paid" || status === "Unpaid" ? status : "Pending";
}

// "Onara Dinethma" + "January"/2026 -> Onara_Dinethma_Payment_January_2026
export function monthlyPaymentBaseName(teacherName, month, year) {
  const safeName =
    String(teacherName || "")
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "Teacher";
  return `${safeName}_Payment_${month}_${year}`;
}

// "Onara Dinethma" + 2026 -> Onara_Dinethma_Payment_Yearly_2026
export function yearlyPaymentBaseName(teacherName, year) {
  const safeName =
    String(teacherName || "")
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "") || "Teacher";
  return `${safeName}_Payment_Yearly_${year}`;
}

// Institute-wide filename: Payment_Report_January_2026
export function instituteMonthlyBaseName(month, year) {
  return `Payment_Report_${month}_${year}`;
}

// Institute-wide yearly filename: Payment_Report_Yearly_2026
export function instituteYearlyBaseName(year) {
  return `Payment_Report_Yearly_${year}`;
}

const classOf = (p) =>
  `${p.subject || ""}${p.grade ? ` - ${gradeLabel(p.grade)}` : ""}${p.classType ? ` - ${p.classType}` : ""}`;

const studentOf = (p) =>
  `${p.firstName || ""} ${p.lastName || ""}`.trim() || p.studentName || "";

// The one place the document layout lives. Both the per-teacher report and the
// institute-wide report render through this, so they stay identical apart from
// their heading, their meta block and one column.
// tableStyles is an optional per-document override merged over the shared
// defaults. It exists for the delivery report, which carries considerably
// more columns (address, contact, grade/batch, subject, teacher on top of the
// tracking fields) and needs a slightly smaller font to stay on one page.
// Every existing caller omits it and renders exactly as before.
export function buildAndSave({ title, meta, columns, rows, fileBaseName, summary, tableStyles }) {
  // Landscape: eight columns (including a full email address and a class
  // label) do not fit across portrait A4 — they wrap mid-word and the
  // document becomes hard to read.
  const pdf = new jsPDF({ orientation: "landscape" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  let y = 20;

  pdf.setTextColor(...COLORS.navy);
  pdf.setFontSize(18);
  pdf.text(title, 14, y);

  y += 3;
  pdf.setDrawColor(...COLORS.orange);
  pdf.setLineWidth(0.8);
  pdf.line(14, y, pageWidth - 14, y);

  y += 9;
  pdf.setFontSize(11);
  meta.forEach(([label, value]) => {
    pdf.setTextColor(...COLORS.muted);
    pdf.text(`${label}:`, 14, y);
    pdf.setTextColor(...COLORS.navy);
    pdf.text(String(value), 50, y);
    y += 7;
  });

  const normalised = rows.map((p) => ({ ...p, status: displayPaymentStatus(p.status) }));
  const paid = normalised
    .filter((p) => p.status === "Paid")
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const total = normalised.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  autoTable(pdf, {
    startY: y + 3,
    head: [columns.map((c) => c.header)],
    body: normalised.map((p) => columns.map((c) => c.value(p))),
    styles: { fontSize: 8.5, cellPadding: 2.5, overflow: "linebreak", ...(tableStyles || {}) },
    headStyles: { fillColor: COLORS.navy, textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: COLORS.zebra },
    margin: { left: 14, right: 14 },
    // Explicit widths so the long columns (email, class) get the room and
    // the short ones stop wrapping their own headings.
    columnStyles: Object.fromEntries(
      columns.map((c, i) => [i, { cellWidth: c.width, ...(c.align ? { halign: c.align } : {}) }])
    ),
  });

  let summaryY = (pdf.lastAutoTable?.finalY || y) + 10;
  pdf.setFontSize(11);
  // Callers that aren't money-based (e.g. the delivery report) pass their own
  // summary lines; payment documents keep the totals they always had.
  (summary || [
    ["Payments", String(normalised.length)],
    ["Total collected (Paid)", `Rs. ${paid.toLocaleString()}`],
    ["Total of all records", `Rs. ${total.toLocaleString()}`],
  ]).forEach(([label, value]) => {
    pdf.setTextColor(...COLORS.muted);
    pdf.text(`${label}:`, 14, summaryY);
    pdf.setTextColor(...COLORS.navy);
    pdf.text(value, 70, summaryY);
    summaryY += 7;
  });

  pdf.setFontSize(9);
  pdf.setTextColor(...COLORS.muted);
  pdf.text("Guru Online Institute — generated automatically.", 14, summaryY + 4);

  pdf.save(`${fileBaseName}.pdf`);
  return true;
}

/**
 * Per-teacher monthly payment report.
 *
 * `month` and `year` are always passed in explicitly by the caller, which is
 * what stops a report button from producing the latest month.
 *
 * @returns {boolean} false when there is nothing to write
 */
export function downloadMonthlyPaymentPdf({ teacherName, month, year, className, rows, mode = "monthly" }) {
  if (!rows || rows.length === 0) return false;

  const yearly = mode === "yearly";

  return buildAndSave({
    title: yearly ? "Yearly Payment Report" : "Monthly Payment Report",
    meta: [
      ["Teacher", teacherName || "—"],
      ["Class", className || "All classes"],
      [yearly ? "Year" : "Month", yearly ? String(year) : `${month} ${year}`],
      ["Generated", new Date().toLocaleString()],
    ],
    columns: [
      { header: "Student", width: 40, value: studentOf },
      // A yearly report spans twelve months, so each row has to say which.
      ...(yearly ? [{ header: "Month", width: 24, value: (p) => p.paymentMonth || "" }] : []),
      { header: "Email", width: yearly ? 48 : 62, value: (p) => p.email || "" },
      { header: "Class", width: 38, value: classOf },
      { header: "Amount (Rs.)", width: 24, align: "right", value: (p) => (Number(p.amount) || 0).toLocaleString() },
      { header: "Method", width: 22, value: (p) => p.paymentMethod || "" },
      { header: "Status", width: 20, value: (p) => p.status || "" },
      { header: "Receipt No", width: 38, value: (p) => p.receiptNumber || "" },
      { header: "Paid On", width: 21, value: (p) => (p.createdAt ? new Date(p.createdAt).toLocaleDateString() : "") },
    ],
    rows,
    fileBaseName: yearly
      ? yearlyPaymentBaseName(teacherName, year)
      : monthlyPaymentBaseName(teacherName, month, year),
  });
}

/**
 * Institute-wide monthly payment report (Admin). Same layout, but the Email
 * column is replaced by Teacher so one document covers every teacher for that
 * month. Contains only the records the Admin Payments page already shows.
 *
 * @returns {boolean} false when there is nothing to write
 */
export function downloadInstituteMonthlyPaymentPdf({ month, year, rows, scopeLabel, mode = "monthly" }) {
  if (!rows || rows.length === 0) return false;

  const yearly = mode === "yearly";
  const teachers = new Set(rows.map((p) => p.teacher || "—"));

  return buildAndSave({
    title: yearly ? "Yearly Payment Report" : "Monthly Payment Report",
    meta: [
      ["Scope", scopeLabel || "All teachers"],
      ["Teachers", String(teachers.size)],
      [yearly ? "Year" : "Month", yearly ? String(year) : `${month} ${year}`],
      ["Generated", new Date().toLocaleString()],
    ],
    columns: [
      { header: "Student", width: 42, value: studentOf },
      { header: "Teacher", width: 40, value: (p) => p.teacher || "" },
      ...(yearly ? [{ header: "Month", width: 24, value: (p) => p.paymentMonth || "" }] : []),
      { header: "Class", width: yearly ? 34 : 44, value: classOf },
      { header: "Amount (Rs.)", width: 26, align: "right", value: (p) => (Number(p.amount) || 0).toLocaleString() },
      { header: "Method", width: 22, value: (p) => p.paymentMethod || "" },
      { header: "Status", width: 20, value: (p) => p.status || "" },
      { header: "Receipt No", width: 39, value: (p) => p.receiptNumber || "" },
      { header: "Paid On", width: 22, value: (p) => (p.createdAt ? new Date(p.createdAt).toLocaleDateString() : "") },
    ],
    rows,
    fileBaseName: yearly ? instituteYearlyBaseName(year) : instituteMonthlyBaseName(month, year),
  });
}
