import { buildAndSave } from "./paymentDocument";
import { formatClassLabel } from "./classLevels";

// Monthly delivery report for Admin -> Delivery Tracking.
//
// Reuses the SAME jsPDF/autoTable layout builder the payment documents use
// (utils/paymentDocument.js) rather than introducing a second PDF system — the
// header rule, table styling, summary block and footer are all identical.
//
// Built entirely from the MaterialRequest records the page already loaded: no
// new collection, no new endpoint, nothing generated server-side.

const MONTH_ORDER = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// "Requested" is what the workflow calls the stored "Pending" state.
const displayStatus = (status) => (status === "Pending" ? "Requested" : status || "—");

const fmt = (d) => (d ? new Date(d).toLocaleDateString() : "—");

const classLabel = (grade, classType) => formatClassLabel(grade, classType) || "—";

// The address the parcel is actually going to.
//
// deliveryAddress is stored ON the MaterialRequest, captured from the
// student's profile when the order was placed, so it reflects where they
// asked for it at that time. getAllRequests already falls back to the
// student's current profile address for orders raised before an address
// could be entered at all — so by the time a record reaches here, this field
// is the correct one to print, and the student's unrelated profile address is
// never preferred over an address the order carries itself.
const deliveryAddressOf = (o) => {
  const address = (o.deliveryAddress || "").trim();
  return address || "—";
};

// Delivery_Report_January_2026
export function deliveryReportBaseName(month, year) {
  return `Delivery_Report_${month}_${year}`;
}

/**
 * Filters the given requests down to ONE calendar month by their requested
 * date (createdAt) and writes the PDF.
 *
 * @param {object} opts
 * @param {string} opts.month  e.g. "January"
 * @param {string|number} opts.year
 * @param {Array}  opts.orders  every MaterialRequest the page has loaded
 * @returns {number} how many records the report contains (0 = nothing written)
 */
export function downloadDeliveryReportPdf({ month, year, orders }) {
  const monthIndex = MONTH_ORDER.indexOf(month);
  if (monthIndex === -1) return 0;

  // Scoped on the REQUESTED date, so a record belongs to the month it was
  // raised in regardless of when it was later delivered.
  const rows = (orders || []).filter((o) => {
    if (!o.createdAt) return false;
    const d = new Date(o.createdAt);
    return d.getMonth() === monthIndex && d.getFullYear() === Number(year);
  });

  if (rows.length === 0) return 0;

  // buildAndSave normalises a `status` field through the PAYMENT status map,
  // so the delivery status travels under its own key and is read from there.
  const prepared = rows.map((o) => ({ ...o, deliveryStatus: displayStatus(o.status) }));

  const counts = prepared.reduce((acc, o) => {
    acc[o.deliveryStatus] = (acc[o.deliveryStatus] || 0) + 1;
    return acc;
  }, {});

  buildAndSave({
    title: "Monthly Delivery Report",
    meta: [
      ["Month", `${month} ${year}`],
      ["Records", String(prepared.length)],
      ["Generated", new Date().toLocaleString()],
    ],
    // Landscape A4 is 297mm wide; less the 14mm margins on each side that
    // leaves 269mm of printable width, and these total 267mm. Tracking code
    // is given enough room to hold a full "OGR-DLV-yyyymmdd-nnnnnn" on ONE
    // line — at a narrower width it wrapped mid-code, which made the single
    // most important field for chasing a parcel hard to read. The delivery
    // address gets the next largest share for the same practical reason.
    columns: [
      { header: "Student", width: 24, value: (o) => o.studentName || "—" },
      { header: "Contact", width: 17, value: (o) => o.studentPhone || "—" },
      { header: "Grade / batch", width: 24, value: (o) => classLabel(o.grade, o.classType) },
      { header: "Subject", width: 15, value: (o) => o.subject || "—" },
      { header: "Teacher", width: 21, value: (o) => o.teacherName || "—" },
      { header: "Material", width: 21, value: (o) => o.lessonTitle || "—" },
      { header: "Delivery address", width: 33, value: (o) => deliveryAddressOf(o) },
      // 35mm = the measured width of "OGR-DLV-yyyymmdd-nnnnnn" at 7pt
      // (31.4mm) plus the 1.8mm cell padding on each side. Anything less and
      // the code breaks across two lines.
      { header: "Tracking code", width: 35, value: (o) => o.trackingNumber || "—" },
      { header: "Requested", width: 17, value: (o) => fmt(o.createdAt) },
      { header: "Status", width: 15, value: (o) => o.deliveryStatus },
      { header: "Approved", width: 15, value: (o) => fmt(o.approvedDate) },
      { header: "In transit", width: 15, value: (o) => fmt(o.dispatchedDate) },
      { header: "Delivered", width: 15, value: (o) => fmt(o.deliveredDate) },
    ],
    // Five more columns than before, so the type is a little smaller to keep
    // the table on the page.
    tableStyles: { fontSize: 7, cellPadding: 1.8 },
    rows: prepared,
    summary: [
      ["Total records", String(prepared.length)],
      ["Delivered", String(counts.Delivered || 0)],
      ["In transit", String(counts["In Transit"] || 0)],
      ["Approved", String(counts.Approved || 0)],
      ["Requested", String(counts.Requested || 0)],
      ["Rejected", String(counts.Rejected || 0)],
    ],
    fileBaseName: deliveryReportBaseName(month, year),
  });

  return prepared.length;
}
