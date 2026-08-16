import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Download, FileEarmarkText } from "react-bootstrap-icons";

import API from "../../services/api";
import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import { formatGradeLabel as gradeLabel } from "../../utils/classLevels";
import {
  downloadMonthlyPaymentPdf,
  downloadInstituteMonthlyPaymentPdf,
  displayPaymentStatus,
} from "../../utils/paymentDocument";

// Dedicated Payment Reports page for an admin. The Payments page is now only
// the starting point — it links here and does no report generation itself.
//
// Data comes from the SAME endpoint the Admin Payments page uses,
// GET /api/payment, which is requireAuth + requireRole("admin"). This page
// therefore shows exactly what the admin is already authorised to see and
// grants nothing extra. No id is taken from the URL.
//
// PDFs are produced by the shared utils/paymentDocument.js generator.

const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

const MONTH_ORDER = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function AdminPaymentReports() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(localStorage.getItem("theme") === "dark");

  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [reportType, setReportType] = useState("monthly"); // monthly | yearly
  const [month, setMonth] = useState(MONTH_ORDER[new Date().getMonth()]);
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [teacher, setTeacher] = useState(""); // "" = all teachers

  // Narrows the monthly-document list to one teacher. "" = all teachers.
  const [documentTeacher, setDocumentTeacher] = useState("");

  const [report, setReport] = useState(null);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    setDarkMode(localStorage.getItem("theme") === "dark");
    loadPayments();
  }, []);

  const loadPayments = async () => {
    setLoading(true);
    try {
      const res = await API.get("/payment");
      setPayments(
        (res.data || []).map((p) => ({
          id: p._id,
          firstName: p.firstName,
          lastName: p.lastName,
          studentName: `${p.firstName || ""} ${p.lastName || ""}`.trim(),
          email: p.email,
          teacher: p.teacher,
          subject: p.subject,
          grade: p.grade,
          classType: p.classType,
          amount: p.amount,
          paymentMethod: p.paymentMethod,
          status: displayPaymentStatus(p.status),
          receiptNumber: p.receiptNumber,
          paymentMonth: p.paymentMonth,
          paymentYear: p.paymentYear,
          createdAt: p.createdAt,
        }))
      );
    } catch (err) {
      console.error("Error loading payments:", err);
      setPayments([]);
    } finally {
      setLoading(false);
    }
  };

  const yearOptions = useMemo(() => {
    const years = new Set(payments.map((p) => String(p.paymentYear)).filter(Boolean));
    years.add(String(new Date().getFullYear()));
    return [...years].sort((a, b) => Number(b) - Number(a));
  }, [payments]);

  const teacherOptions = useMemo(
    () => [...new Set(payments.map((p) => p.teacher).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [payments]
  );

  const generate = () => {
    const rows = payments.filter((p) => {
      const periodMatches =
        reportType === "yearly"
          ? String(p.paymentYear) === String(year)
          : p.paymentMonth === month && String(p.paymentYear) === String(year);
      return periodMatches && (!teacher || p.teacher === teacher);
    });

    const label = reportType === "yearly" ? `${year}` : `${month} ${year}`;

    if (rows.length === 0) {
      setReport(null);
      setMessage({
        type: "error",
        text: teacher
          ? `No payment records found for ${teacher} in ${label}.`
          : `No payment records found for ${label}.`,
      });
      return;
    }

    setReport({ type: reportType, month, year, label, teacher, rows });
    setMessage({
      type: "success",
      text: `${label} report generated — ${rows.length} payment${rows.length !== 1 ? "s" : ""}.`,
    });
  };

  const download = () => {
    if (!report) return;
    // One teacher selected -> the per-teacher document. All teachers -> the
    // institute-wide document, which carries a Teacher column.
    if (report.teacher) {
      downloadMonthlyPaymentPdf({
        teacherName: report.teacher,
        month: report.month,
        year: report.year,
        className: "All classes",
        rows: report.rows,
        mode: report.type,
      });
    } else {
      downloadInstituteMonthlyPaymentPdf({
        month: report.month,
        year: report.year,
        rows: report.rows,
        scopeLabel: "All teachers",
        mode: report.type,
      });
    }
  };

  // ================= MONTHLY PAYMENT DOCUMENTS =================
  // Built entirely from `payments`, already loaded from the existing
  // GET /api/payment — no new model, route or PDF generator. The document
  // itself is produced by the same utils/paymentDocument.js the Teacher
  // Payments page uses, so both roles get an identical file.

  // Every (teacher, month) pair that actually has payment records.
  const documentGroups = useMemo(() => {
    const byKey = new Map();
    payments.forEach((p) => {
      if (!p.paymentMonth || !p.paymentYear) return;
      const teacher = p.teacher || "Unknown teacher";
      const key = `${teacher}|${p.paymentMonth}|${p.paymentYear}`;
      if (!byKey.has(key)) {
        byKey.set(key, {
          key,
          teacher,
          month: p.paymentMonth,
          year: Number(p.paymentYear),
          rows: [],
        });
      }
      byKey.get(key).rows.push(p);
    });

    return [...byKey.values()].sort(
      (a, b) =>
        a.teacher.localeCompare(b.teacher) ||
        b.year - a.year ||
        MONTH_ORDER.indexOf(b.month) - MONTH_ORDER.indexOf(a.month)
    );
  }, [payments]);

  const documentTeachers = useMemo(
    () => [...new Set(documentGroups.map((g) => g.teacher))].sort((a, b) => a.localeCompare(b)),
    [documentGroups]
  );

  const visibleDocumentGroups = useMemo(
    () => (documentTeacher ? documentGroups.filter((g) => g.teacher === documentTeacher) : documentGroups),
    [documentGroups, documentTeacher]
  );

  // Each Download button passes its OWN group, so it can never fall back to
  // the latest month or another teacher.
  const downloadGroup = (group) =>
    downloadMonthlyPaymentPdf({
      teacherName: group.teacher,
      month: group.month,
      year: group.year,
      className: "All classes",
      rows: group.rows,
    });


  const totals = useMemo(() => {
    if (!report) return { count: 0, collected: 0, all: 0, teachers: 0 };
    const collected = report.rows
      .filter((p) => p.status === "Paid")
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const all = report.rows.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    return {
      count: report.rows.length,
      collected,
      all,
      teachers: new Set(report.rows.map((p) => p.teacher)).size,
    };
  }, [report]);

  const t = {
    page: darkMode ? COLORS.navy : COLORS.bg,
    surface: darkMode ? "rgba(255,255,255,0.06)" : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.04)" : COLORS.bg,
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.10)",
    text: darkMode ? COLORS.white : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
  };

  const field = {
    background: t.surfaceSoft,
    color: t.text,
    border: `1px solid ${t.border}`,
    fontSize: 13,
  };

  return (
    <div className="container-fluid p-0" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <div className="row g-0">
        <AdminSidebar />

        <div className="col" style={{ background: t.page, minHeight: "100vh" }}>
          <AdminTopNavbar title="Payment reports" subtitle="Generate monthly and yearly payment reports" />

          <div className="container-fluid p-4">
            <button
              className="btn rounded-pill fw-bold px-3 mb-3 d-inline-flex align-items-center gap-2"
              style={{ background: t.surface, color: t.text, border: `1px solid ${t.border}`, fontSize: 13 }}
              onClick={() => navigate("/admin-payments")}
            >
              <ArrowLeft size={14} />
              Back to Payments
            </button>

            {/* ================= REPORT BUILDER ================= */}
            <div className="rounded-4 p-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <h5 className="fw-bold mb-1" style={{ fontSize: 15, color: t.text }}>Generate a payment report</h5>
              <p className="mb-3" style={{ fontSize: 12.5, color: t.textMuted }}>
                Choose a monthly or yearly report, pick the period, then generate it.
              </p>

              <div className="row g-3 align-items-end">
                <div className="col-md-3">
                  <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>Report type</label>
                  <select
                    className="form-select rounded-3"
                    value={reportType}
                    onChange={(e) => { setReportType(e.target.value); setReport(null); setMessage(null); }}
                    style={field}
                  >
                    <option value="monthly">Monthly report</option>
                    <option value="yearly">Yearly report</option>
                  </select>
                </div>

                {reportType === "monthly" && (
                  <div className="col-md-2">
                    <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>Month</label>
                    <select
                      className="form-select rounded-3"
                      value={month}
                      onChange={(e) => { setMonth(e.target.value); setReport(null); setMessage(null); }}
                      style={field}
                    >
                      {MONTH_ORDER.map((m) => (<option key={m} value={m}>{m}</option>))}
                    </select>
                  </div>
                )}

                <div className="col-md-2">
                  <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>Year</label>
                  <select
                    className="form-select rounded-3"
                    value={year}
                    onChange={(e) => { setYear(e.target.value); setReport(null); setMessage(null); }}
                    style={field}
                  >
                    {yearOptions.map((y) => (<option key={y} value={y}>{y}</option>))}
                  </select>
                </div>

                <div className="col-md-3">
                  <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>Teacher</label>
                  <select
                    className="form-select rounded-3"
                    value={teacher}
                    onChange={(e) => { setTeacher(e.target.value); setReport(null); setMessage(null); }}
                    style={field}
                  >
                    <option value="">All teachers</option>
                    {teacherOptions.map((name) => (<option key={name} value={name}>{name}</option>))}
                  </select>
                </div>

                <div className="col-md-2">
                  <button
                    className="btn rounded-pill fw-bold px-3 w-100 d-flex align-items-center justify-content-center gap-2"
                    style={{ background: COLORS.primary, color: "#fff", border: "none", fontSize: 13 }}
                    onClick={generate}
                    disabled={loading}
                  >
                    <FileEarmarkText size={14} />
                    Generate
                  </button>
                </div>
              </div>

              {message && (
                <div
                  className="rounded-3 mt-3 px-3 py-2"
                  style={{
                    background: t.surfaceSoft,
                    fontSize: 12.5,
                    color: message.type === "error" ? "#DC3545" : "#198754",
                  }}
                >
                  {message.text}
                </div>
              )}
            </div>

            {/* ================= GENERATED REPORT ================= */}
            {report && (
              <div className="rounded-4 p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                <div className="d-flex justify-content-between align-items-start flex-wrap gap-3 mb-3">
                  <div>
                    <h5 className="fw-bold mb-1" style={{ fontSize: 15, color: t.text }}>
                      {report.type === "yearly" ? "Yearly" : "Monthly"} payment report — {report.label}
                    </h5>
                    <div style={{ fontSize: 12.5, color: t.textMuted }}>
                      {report.teacher || "All teachers"} · {totals.teachers} teacher{totals.teachers !== 1 ? "s" : ""} ·
                      {" "}{totals.count} payment{totals.count !== 1 ? "s" : ""} ·
                      {" "}Collected Rs. {totals.collected.toLocaleString()} · All records Rs. {totals.all.toLocaleString()}
                    </div>
                  </div>

                  <button
                    className="btn rounded-pill fw-bold px-4 d-flex align-items-center gap-2"
                    style={{ background: COLORS.navy, color: "#fff", border: "none", fontSize: 13 }}
                    onClick={download}
                  >
                    <Download size={14} />
                    Download PDF
                  </button>
                </div>

                <div className="table-responsive" style={{ maxHeight: 460, overflowY: "auto" }}>
                  <table className="table align-middle mb-0" style={{ fontSize: 12.5 }}>
                    <thead>
                      <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                        {["Student", "Teacher", ...(report.type === "yearly" ? ["Month"] : []), "Class", "Amount", "Method", "Status", "Receipt no"].map((h) => (
                          <th key={h} style={{ color: t.textMuted, fontWeight: 700, fontSize: 11, textTransform: "uppercase", border: "none" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {report.rows.map((p) => (
                        <tr key={p.id} style={{ borderBottom: `1px solid ${t.border}` }}>
                          <td style={{ color: t.text, fontWeight: 600 }}>{p.studentName || "Student"}</td>
                          <td style={{ color: t.textMuted }}>{p.teacher}</td>
                          {report.type === "yearly" && (
                            <td style={{ color: t.textMuted }}>{p.paymentMonth}</td>
                          )}
                          <td style={{ color: t.textMuted }}>
                            {p.subject}{p.grade ? ` - ${gradeLabel(p.grade)}` : ""}{p.classType ? ` - ${p.classType}` : ""}
                          </td>
                          <td style={{ color: t.text }}>Rs. {(Number(p.amount) || 0).toLocaleString()}</td>
                          <td style={{ color: t.textMuted }}>{p.paymentMethod}</td>
                          <td style={{ color: t.text }}>{p.status}</td>
                          <td style={{ color: t.textMuted }}>{p.receiptNumber}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            {/* ================= MONTHLY PAYMENT DOCUMENTS =================
                One row per teacher per month. Every Download button passes its
                own group to the shared generator, so it can never return the
                latest month or another teacher's records. */}
            {documentGroups.length > 0 && (
              <div className="rounded-4 p-4 mt-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                <h5 className="fw-bold mb-1" style={{ fontSize: 15, color: t.text }}>
                  Monthly payment documents
                </h5>
                <p className="mb-3" style={{ fontSize: 12.5, color: t.textMuted }}>
                  Download a teacher's payment document for a specific month.
                </p>

                <div className="row g-3 align-items-end mb-3">
                  <div className="col-md-5">
                    <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>Teacher</label>
                    <select
                      className="form-select rounded-3"
                      value={documentTeacher}
                      onChange={(e) => setDocumentTeacher(e.target.value)}
                      style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}`, fontSize: 13 }}
                    >
                      <option value="">All teachers</option>
                      {documentTeachers.map((name) => (
                        <option key={name} value={name}>{name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ maxHeight: 320, overflowY: "auto" }}>
                  {visibleDocumentGroups.map((g) => {
                    const collected = g.rows
                      .filter((r) => r.status === "Approved" || r.status === "Success")
                      .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

                    return (
                      <div
                        key={g.key}
                        className="d-flex align-items-center justify-content-between py-2 gap-3 flex-wrap"
                        style={{ borderBottom: `1px solid ${t.border}` }}
                      >
                        <div>
                          <div className="fw-bold" style={{ fontSize: 13, color: t.text }}>
                            {g.teacher} — {g.month} {g.year}
                          </div>
                          <div style={{ fontSize: 11.5, color: t.textMuted }}>
                            {g.rows.length} payment{g.rows.length !== 1 ? "s" : ""} · Collected Rs. {collected.toLocaleString()}
                          </div>
                        </div>
                        <button
                          className="btn btn-sm rounded-pill fw-bold px-3 d-flex align-items-center gap-2"
                          style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}`, fontSize: 12 }}
                          onClick={() => downloadGroup(g)}
                          title={`Download ${g.teacher} — ${g.month} ${g.year}`}
                        >
                          <Download size={12} />
                          Download
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminPaymentReports;
