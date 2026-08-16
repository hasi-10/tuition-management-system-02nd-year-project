import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Download, FileEarmarkText } from "react-bootstrap-icons";

import API from "../../services/api";
import TeacherSidebar from "../../components/Teacher/TeacherSidebar";
import TeacherTopNavbar from "../../components/Teacher/TeacherTopNavbar";
import { formatGradeLabel as gradeLabel } from "../../utils/classLevels";
import {
  downloadMonthlyPaymentPdf,
  monthlyPaymentBaseName,
  displayPaymentStatus,
} from "../../utils/paymentDocument";

// Dedicated Payment Reports page for a teacher. The Payments page is now only
// the starting point — it links here and does no report generation itself.
//
// Data comes from the SAME endpoint the Payments page uses,
// GET /api/payment/teacher/:teacherId, which requires a JWT and resolves the
// teacher from req.user.id. The teacher id is never taken from the URL here,
// so there is no id for anyone to tamper with; a swapped id on the API is
// rejected with 403 by the backend regardless.
//
// The PDF itself is produced by the shared utils/paymentDocument.js generator,
// the same one the Payments page and the Admin side use.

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

function TeacherPaymentReports() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(localStorage.getItem("theme") === "dark");

  const [payments, setPayments] = useState([]);
  const [teacherName, setTeacherName] = useState("Teacher");
  const [loading, setLoading] = useState(true);

  // Class + month selectors for the per-class report card below.
  const [reportClassId, setReportClassId] = useState("");
  const [reportPeriod, setReportPeriod] = useState(""); // "Month|Year"

  const [reportType, setReportType] = useState("monthly"); // monthly | yearly
  const [month, setMonth] = useState(MONTH_ORDER[new Date().getMonth()]);
  const [year, setYear] = useState(String(new Date().getFullYear()));

  // The generated report, held so it can be viewed before downloading.
  const [report, setReport] = useState(null);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    setDarkMode(localStorage.getItem("theme") === "dark");
    loadPayments();
  }, []);

  const loadPayments = async () => {
    setLoading(true);
    try {
      const email = localStorage.getItem("email");
      const teacherRes = await API.get(`/teachers/email/${email}`);
      setTeacherName(teacherRes.data.name || "Teacher");

      const res = await API.get(`/payment/teacher/${teacherRes.data._id}`);
      const raw = res.data.data || [];

      setPayments(
        raw.map((p) => ({
          id: p._id,
          firstName: p.firstName,
          lastName: p.lastName,
          studentName: `${p.firstName || ""} ${p.lastName || ""}`.trim(),
          email: p.email,
          courseId: p.courseId,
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

  // Every year this teacher has a payment in, plus the current year, so a
  // period with no records can still be chosen and answered with a message.
  const yearOptions = useMemo(() => {
    const years = new Set(payments.map((p) => String(p.paymentYear)).filter(Boolean));
    years.add(String(new Date().getFullYear()));
    return [...years].sort((a, b) => Number(b) - Number(a));
  }, [payments]);

  // Monthly filters on month AND year; yearly filters on year alone. The
  // period always comes from the selections above, never from "most recent".
  const generate = () => {
    const rows = payments.filter((p) =>
      reportType === "yearly"
        ? String(p.paymentYear) === String(year)
        : p.paymentMonth === month && String(p.paymentYear) === String(year)
    );

    const label = reportType === "yearly" ? `${year}` : `${month} ${year}`;

    if (rows.length === 0) {
      setReport(null);
      setMessage({ type: "error", text: `No payment records found for ${label}.` });
      return;
    }

    setReport({ type: reportType, month, year, label, rows });
    setMessage({
      type: "success",
      text: `${label} report generated — ${rows.length} payment${rows.length !== 1 ? "s" : ""}.`,
    });
  };

  const download = () => {
    if (!report) return;
    downloadMonthlyPaymentPdf({
      teacherName,
      month: report.month,
      year: report.year,
      className: "All classes",
      rows: report.rows,
      mode: report.type,
    });
  };

  // ================= MONTHLY PAYMENT REPORT =================
  // Built entirely from `payments`, which is already loaded from the
  // existing GET /api/payment/teacher/:teacherId — real records only, and
  // no new model, route or controller was needed.

  // One entry per class this teacher actually has payments for. Keyed by
  // the real courseId so two classes that read alike (e.g. the same subject
  // in different batches) never collapse into one.
  const reportClasses = useMemo(() => {
    const byCourse = new Map();
    payments.forEach((p) => {
      const id = String(p.courseId || "");
      if (!id || byCourse.has(id)) return;
      byCourse.set(id, {
        courseId: id,
        label: `${p.subject || "Class"} – ${p.grade || ""}${p.classType ? ` – ${p.classType}` : ""}`,
      });
    });
    return [...byCourse.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [payments]);

  // Only months/years that really occur in this teacher's payment records.
  const reportPeriods = useMemo(() => {
    const seen = new Set();
    payments.forEach((p) => {
      if (p.paymentMonth && p.paymentYear) seen.add(`${p.paymentMonth}|${p.paymentYear}`);
    });
    return [...seen]
      .map((k) => {
        const [month, year] = k.split("|");
        return { key: k, month, year: Number(year), label: `${month} ${year}` };
      })
      .sort((a, b) => (b.year - a.year) || MONTH_ORDER.indexOf(b.month) - MONTH_ORDER.indexOf(a.month));
  }, [payments]);

  const reportRows = useMemo(() => {
    if (!reportClassId || !reportPeriod) return [];
    const [month, year] = reportPeriod.split("|");
    return payments.filter(
      (p) =>
        String(p.courseId || "") === reportClassId &&
        p.paymentMonth === month &&
        String(p.paymentYear) === year
    );
  }, [payments, reportClassId, reportPeriod]);

  const reportTotal = reportRows.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const reportPaidTotal = reportRows
    .filter((p) => p.status === "Paid" || p.status === "Approved")
    .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  // Rows for one specific month, optionally narrowed to one class. Kept
  // separate from `reportRows` so a per-month download button can ask for its
  // OWN month rather than whatever is currently selected in the dropdowns —
  // that is what stops every button downloading the latest month.
  const rowsFor = (periodKey, courseId = "") => {
    const [month, year] = String(periodKey).split("|");
    return payments.filter(
      (p) =>
        p.paymentMonth === month &&
        String(p.paymentYear) === year &&
        (!courseId || String(p.courseId || "") === courseId)
    );
  };

  // "Udara Sandamal" + "January"/2026 -> Udara_Sandamal_Payment_January_2026
  const documentBaseName = (month, year) => monthlyPaymentBaseName(teacherName, month, year);

  // Delegates to the shared generator in utils/paymentDocument.js so the
  // Teacher and Admin pages produce exactly the same document.
  //
  // `periodKey` is always passed in explicitly by the caller, so the file
  // produced is always the month the teacher actually clicked.
  const downloadMonthlyPdf = (periodKey, courseId = "") => {
    const [month, year] = String(periodKey).split("|");
    const cls = courseId ? reportClasses.find((c) => c.courseId === courseId) : null;

    downloadMonthlyPaymentPdf({
      teacherName,
      month,
      year,
      className: cls ? cls.label : "All classes",
      rows: rowsFor(periodKey, courseId),
    });
  };

  // CSV so it opens directly in Excel/Sheets with no extra dependency.
  const downloadReport = () => {
    if (reportRows.length === 0) return;

    const cls = reportClasses.find((c) => c.courseId === reportClassId);
    const period = reportPeriods.find((p) => p.key === reportPeriod);

    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [
      [esc("Monthly Payment Report")],
      [esc("Class"), esc(cls?.label || "")],
      [esc("Month"), esc(period?.label || "")],
      [esc("Generated"), esc(new Date().toLocaleString())],
      [],
      ["Student", "Email", "Month", "Year", "Amount (Rs.)", "Method", "Status", "Receipt No", "Paid On"].map(esc),
      ...reportRows.map((p) =>
        [
          esc(`${p.firstName || ""} ${p.lastName || ""}`.trim()),
          esc(p.email || ""),
          esc(p.paymentMonth || ""),
          esc(p.paymentYear || ""),
          esc(Number(p.amount) || 0),
          esc(p.paymentMethod || ""),
          esc(p.status || ""),
          esc(p.receiptNumber || ""),
          esc(p.createdAt ? new Date(p.createdAt).toLocaleDateString() : ""),
        ]
      ),
      [],
      [esc("Students"), esc(reportRows.length)],
      [esc("Total collected (Paid/Approved)"), esc(reportPaidTotal)],
      [esc("Total of all records"), esc(reportTotal)],
    ];

    // The BOM makes Excel read the file as UTF-8 rather than mangling it.
    const csv = "﻿" + lines.map((r) => r.join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${documentBaseName(period?.month || "", period?.year || "")}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const totals = useMemo(() => {
    if (!report) return { count: 0, collected: 0, all: 0 };
    const collected = report.rows
      .filter((p) => p.status === "Paid")
      .reduce((s, p) => s + (Number(p.amount) || 0), 0);
    const all = report.rows.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    return { count: report.rows.length, collected, all };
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

  // Same status badge colours the Payments page uses.
  const statusTone = (status) => {
    if (status === "Paid") return { bg: "rgba(16,185,129,0.14)", color: "#10b981" };
    if (status === "Unpaid") return { bg: "rgba(239,68,68,0.14)", color: "#ef4444" };
    if (status === "Pending")
      return {
        bg: darkMode ? "rgba(255,255,255,0.14)" : "rgba(0,24,69,0.12)",
        color: t.text,
      };
    return { bg: t.surfaceSoft, color: t.textMuted };
  };

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <TeacherSidebar />

      <div className="flex-grow-1" style={{ background: t.page, minHeight: "100vh", overflowY: "auto", height: "100vh" }}>
        <TeacherTopNavbar title="Payment reports" />

        <div className="container-fluid px-4 py-4">
          <button
            className="btn rounded-pill fw-bold px-3 mb-3 d-inline-flex align-items-center gap-2"
            style={{ background: t.surface, color: t.text, border: `1px solid ${t.border}`, fontSize: 13 }}
            onClick={() => navigate("/teacher-payment")}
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
                <div className="col-md-3">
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

              <div className="col-md-4 d-flex gap-2">
                <button
                  className="btn rounded-pill fw-bold px-4 w-100 d-flex align-items-center justify-content-center gap-2"
                  style={{ background: COLORS.primary, color: "#fff", border: "none", fontSize: 13 }}
                  onClick={generate}
                  disabled={loading}
                >
                  <FileEarmarkText size={14} />
                  Generate report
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
                    {teacherName} · {totals.count} payment{totals.count !== 1 ? "s" : ""} ·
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

              <div className="table-responsive">
                <table className="table align-middle mb-0" style={{ fontSize: 12.5 }}>
                  <thead>
                    <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                      {["Student", ...(report.type === "yearly" ? ["Month"] : []), "Class", "Amount", "Method", "Status", "Receipt no"].map((h) => (
                        <th key={h} style={{ color: t.textMuted, fontWeight: 700, fontSize: 11, textTransform: "uppercase", border: "none" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {report.rows.map((p) => (
                      <tr key={p.id} style={{ borderBottom: `1px solid ${t.border}` }}>
                        <td style={{ color: t.text, fontWeight: 600 }}>{p.studentName || "Student"}</td>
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
          {/* ================= MONTHLY PAYMENT REPORT ================= */}
          <div className="rounded-4 p-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
            <h5 className="fw-bold mb-1" style={{ fontSize: 15, color: t.text }}>Monthly payment report</h5>
            <p className="mb-3" style={{ fontSize: 12.5, color: t.textMuted }}>
              Choose a class and a month to see that month's payments, then download them.
            </p>

            <div className="row g-3 align-items-end">
              <div className="col-md-4">
                <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>Class</label>
                <select
                  className="form-select rounded-3"
                  value={reportClassId}
                  onChange={(e) => setReportClassId(e.target.value)}
                  style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}`, fontSize: 13 }}
                >
                  <option value="">Select a class…</option>
                  {reportClasses.map((c) => (
                    <option key={c.courseId} value={c.courseId}>{c.label}</option>
                  ))}
                </select>
              </div>

              <div className="col-md-4">
                <label className="fw-bold d-block mb-2" style={{ fontSize: 12.5, color: t.text }}>Month</label>
                <select
                  className="form-select rounded-3"
                  value={reportPeriod}
                  onChange={(e) => setReportPeriod(e.target.value)}
                  style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}`, fontSize: 13 }}
                >
                  <option value="">Select a month…</option>
                  {reportPeriods.map((p) => (
                    <option key={p.key} value={p.key}>{p.label}</option>
                  ))}
                </select>
              </div>

              <div className="col-md-4 d-flex gap-2">
                <button
                  className="btn rounded-pill fw-bold px-4 w-100 d-flex align-items-center justify-content-center gap-2"
                  style={{ background: COLORS.primary, color: "#fff", border: "none", fontSize: 13 }}
                  disabled={reportRows.length === 0}
                  // Downloads the month currently selected above — never the
                  // latest month.
                  onClick={() => downloadMonthlyPdf(reportPeriod, reportClassId)}
                  title="Download this month's payment document (PDF)"
                >
                  <Download size={14} />
                  Download PDF
                </button>
                <button
                  className="btn rounded-pill fw-bold px-3"
                  style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}`, fontSize: 13 }}
                  disabled={reportRows.length === 0}
                  onClick={downloadReport}
                  title="Download the same month as a CSV spreadsheet"
                >
                  CSV
                </button>
                {(reportClassId || reportPeriod) && (
                  <button
                    className="btn rounded-pill fw-bold px-3"
                    style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}`, fontSize: 13 }}
                    onClick={() => { setReportClassId(""); setReportPeriod(""); }}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* Preview — so the teacher sees exactly what will be downloaded */}
            {reportClassId && reportPeriod && (
              reportRows.length === 0 ? (
                <div className="rounded-3 mt-3 px-3 py-3 text-center" style={{ background: t.surfaceSoft, color: t.textMuted, fontSize: 12.5 }}>
                  No payments recorded for this class in the selected month.
                </div>
              ) : (
                <>
                  <div className="d-flex flex-wrap gap-3 mt-3 mb-2" style={{ fontSize: 12.5, color: t.textMuted }}>
                    <span><strong style={{ color: t.text }}>{reportRows.length}</strong> student{reportRows.length !== 1 ? "s" : ""}</span>
                    <span>Collected: <strong style={{ color: t.text }}>Rs. {reportPaidTotal.toLocaleString()}</strong></span>
                    <span>All records: <strong style={{ color: t.text }}>Rs. {reportTotal.toLocaleString()}</strong></span>
                  </div>
                  <div className="table-responsive">
                    <table className="table align-middle mb-0" style={{ fontSize: 12.5 }}>
                      <thead>
                        <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                          {["Student", "Amount", "Method", "Status", "Paid On"].map((h) => (
                            <th key={h} style={{ color: t.textMuted, fontWeight: 700, fontSize: 11, textTransform: "uppercase", border: "none" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {reportRows.map((p) => (
                          <tr key={p.id} style={{ borderBottom: `1px solid ${t.border}` }}>
                            <td style={{ color: t.text, fontWeight: 600 }}>{`${p.firstName || ""} ${p.lastName || ""}`.trim() || "Student"}</td>
                            <td style={{ color: t.text }}>Rs. {(Number(p.amount) || 0).toLocaleString()}</td>
                            <td style={{ color: t.textMuted }}>{p.paymentMethod}</td>
                            <td>
                              <span
                                className="rounded-pill px-2 py-1 fw-bold"
                                style={{
                                  background: statusTone(p.status).bg,
                                  color: statusTone(p.status).color,
                                  fontSize: 10.5,
                                }}
                              >
                                {p.status}
                              </span>
                            </td>
                            <td style={{ color: t.textMuted }}>{p.createdAt ? new Date(p.createdAt).toLocaleDateString() : "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )
            )}

            {/* ---- One row per month, each with its own Download ----
                 Every button passes its OWN period key to downloadMonthlyPdf,
                 so each downloads that month's document rather than the most
                 recent one. Covers all classes for the month. */}
            {reportPeriods.length > 0 && (
              <div className="mt-4 pt-3" style={{ borderTop: `1px solid ${t.border}` }}>
                <div className="fw-bold mb-1" style={{ fontSize: 13, color: t.text }}>
                  Monthly documents
                </div>
                <p className="mb-3" style={{ fontSize: 12, color: t.textMuted }}>
                  Download any month directly — all classes included.
                </p>

                {reportPeriods.map((p) => {
                  const monthRows = rowsFor(p.key);
                  const monthPaid = monthRows
                    .filter((r) => r.status === "Paid")
                    .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

                  return (
                    <div
                      key={p.key}
                      className="d-flex align-items-center justify-content-between gap-3 py-2 flex-wrap"
                      style={{ borderBottom: `1px solid ${t.border}` }}
                    >
                      <div>
                        <div className="fw-bold" style={{ fontSize: 13, color: t.text }}>{p.label}</div>
                        <div style={{ fontSize: 11.5, color: t.textMuted }}>
                          {monthRows.length} payment{monthRows.length !== 1 ? "s" : ""} · Collected Rs. {monthPaid.toLocaleString()}
                        </div>
                      </div>
                      <button
                        className="btn btn-sm rounded-pill fw-bold px-3 d-flex align-items-center gap-2"
                        style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}`, fontSize: 12 }}
                        onClick={() => downloadMonthlyPdf(p.key)}
                        disabled={monthRows.length === 0}
                        title={`Download ${p.label} payment document`}
                      >
                        <Download size={12} />
                        Download
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>


        </div>
      </div>
    </div>
  );
}

export default TeacherPaymentReports;
