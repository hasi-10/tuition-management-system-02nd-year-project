import React, { useState, useEffect } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import jsPDF from "jspdf";
import pdfSafe, { pdfSafeRows } from "../../utils/pdfText";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
  ArrowLeft,
  Search,
  PeopleFill,
  CheckCircleFill,
  ClockHistory,
  ExclamationTriangleFill,
  XCircleFill,
  ArrowRepeat,
  ChevronDown,
} from "react-bootstrap-icons";

import TeacherSidebar from "../../components/Teacher/TeacherSidebar";
import TeacherTopNavbar from "../../components/Teacher/TeacherTopNavbar";
import { getPaymentStatusBadge } from "../../utils/paymentStatus";
import logo from "../../assets/image-removebg-preview.png";

// ================= BRAND TOKENS =================
const BRAND = {
  navy: "#001845",
  navyDeep: "#000d29",
  orange: "#FF9204",
  orangeDeep: "#d97600",
  bg: "#F8FAFC",
  white: "#ffffff",
  ink: "#141a2b",
  slate: "#5b6478",
  slateLight: "#8b94a8",
  line: "#e5e9f0",
  success: "#16a34a",
  danger: "#dc3545",
};

// Status -> icon + brand color. Present/Left Early keep conventional
// success/danger semantics; Late uses the brand primary orange.
const STATUS_META = {
  Present: { Icon: CheckCircleFill, color: BRAND.success, bg: "rgba(22,163,74,0.12)" },
  Late: { Icon: ClockHistory, color: BRAND.orange, bg: "rgba(255,146,4,0.14)" },
  "Left Early": { Icon: ExclamationTriangleFill, color: BRAND.danger, bg: "rgba(220,53,69,0.12)" },
  Absent: { Icon: XCircleFill, color: BRAND.slate, bg: "rgba(91,100,120,0.12)" },
};

function StatusBadge({ status }) {
  const cfg = STATUS_META[status] || { Icon: XCircleFill, color: BRAND.slate, bg: "rgba(91,100,120,0.12)" };
  const { Icon, color, bg } = cfg;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "5px 12px",
        borderRadius: 999,
        background: bg,
        color,
        fontSize: 12.5,
        fontWeight: 700,
        fontFamily: "'Inter', sans-serif",
      }}
    >
      <Icon size={11} /> {status}
    </span>
  );
}

function formatTime(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Plain time only (no date) — used inside the reconnect timeline, matching
// the "09:03 AM" style of the per-session breakdown.
function formatTimeOnly(value) {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

// ================= EXPORT HELPERS =================

// YYYY-MM-DD using local date parts (avoids a UTC toISOString() shifting
// the day near midnight) — used both on-PDF and in filenames.
function formatDateForFilename(value) {
  const d = value ? new Date(value) : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// "2027 A/L Batch" + "Theory" -> "2027ALTheory"; "Grade 10" -> "Grade10".
function slugifyGradeClass(grade, classType) {
  if (!grade) return "";
  const alMatch = grade.match(/(\d{4})\s*A\/L\s*Batch/i);
  const base = alMatch ? `${alMatch[1]}AL` : grade.replace(/[^a-zA-Z0-9]/g, "");
  const ct = (classType || "").replace(/[^a-zA-Z0-9]/g, "");
  return `${base}${ct}`;
}

function slugifySubject(subject) {
  return (subject || "Class").replace(/[^a-zA-Z0-9]/g, "");
}

// Loads a same-origin (webpack-bundled) image into a data URL via canvas,
// so it can be embedded with jsPDF's addImage. Rejects on failure rather
// than throwing, so a logo load hiccup never blocks the export.
function loadImageAsDataUrl(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      try {
        resolve(canvas.toDataURL("image/png"));
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = reject;
    img.src = src;
  });
}

function TeacherAttendance() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  // Passed from wherever "View Attendance" / the per-session Attendance
  // button was clicked (TeacherAttendanceList.js / TeacherClasses.js) — the
  // roster endpoint itself doesn't return subject/grade/teacher/date, so
  // this is the only source for the export header without a new API call.
  const classInfo = location.state || {};

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  // Only one student's reconnect timeline expanded at a time.
  const [expandedStudentId, setExpandedStudentId] = useState(null);
  const [searchFocused, setSearchFocused] = useState(false);
  // Monthly Payment Status Indicator — same shared map Admin's Students
  // list and TeacherStudent.js also read; teachers can only view it here,
  // never change it.
  const [paymentStatusMap, setPaymentStatusMap] = useState({});

  const toggleTimeline = (studentId) => {
    setExpandedStudentId((prev) => (prev === studentId ? null : studentId));
  };

  useEffect(() => {
    loadAttendance();
    axios
      .get("http://localhost:5000/api/payment/status-all")
      .then((res) => setPaymentStatusMap(res.data?.data || {}))
      .catch((err) => console.log(err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  const loadAttendance = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await axios.get(`http://localhost:5000/api/attendance/class/${sessionId}`);
      setRecords(res.data?.data || []);
    } catch (err) {
      console.log(err);
      setError(
        err.response?.data?.message ||
          "Unable to load attendance for this class right now. Please try again."
      );
      setRecords([]);
    } finally {
      setLoading(false);
    }
  };

  // ---- summary counts, derived from the fetched records ----
  const total = records.length;
  const presentCount = records.filter((r) => r.status === "Present").length;
  const lateCount = records.filter((r) => r.status === "Late").length;
  const leftEarlyCount = records.filter((r) => r.status === "Left Early").length;
  const absentCount = records.filter((r) => r.status === "Absent").length;

  // ---- search filter + alphabetical sort (student name) ----
  const visible = records
    .filter((r) => !search.trim() || (r.studentName || "").toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => (a.studentName || "").localeCompare(b.studentName || ""));

  // Exports always cover the whole class roster, not just what the current
  // search happens to be filtering to.
  const exportRows = [...records].sort((a, b) => (a.studentName || "").localeCompare(b.studentName || ""));

  const filenameBase = `Attendance_${slugifySubject(classInfo.subject)}_${slugifyGradeClass(classInfo.grade, classInfo.classType)}_${formatDateForFilename(classInfo.date)}`;

  const tableHead = ["Student Name", "Status", "Join Time", "Leave Time", "Duration", "Reconnects"];
  const tableBody = exportRows.map((r) => [
    r.studentName || "Unknown",
    r.status,
    formatTime(r.joinTime),
    formatTime(r.leaveTime),
    r.durationMinutes != null ? `${r.durationMinutes} min` : "—",
    String(r.reconnectCount || 0),
  ]);

  const handleExportPDF = async () => {
    const doc = new jsPDF({ orientation: "landscape" });

    try {
      const logoDataUrl = await loadImageAsDataUrl(logo);
      doc.addImage(logoDataUrl, "PNG", 14, 8, 20, 16);
    } catch (err) {
      console.log("Logo failed to load for PDF export (continuing without it):", err);
    }

    doc.setFontSize(16);
    doc.setFont(undefined, "bold");
    doc.text("O'Guru Online", 38, 16);

    doc.setFontSize(10);
    doc.setFont(undefined, "normal");
    let y = 30;
    [
      ["Subject", classInfo.subject || "—"],
      ["Grade", classInfo.grade || "—"],
      ["Class Type", classInfo.classType || "—"],
      ["Teacher", classInfo.teacherName || "—"],
      ["Date", formatDateForFilename(classInfo.date)],
    ].forEach(([label, value]) => {
      doc.text(pdfSafe(`${label}: ${value}`), 14, y);
      y += 6;
    });

    autoTable(doc, {
      startY: y + 4,
      head: [tableHead],
      // Guards against an emoji in a student name producing mojibake.
      body: pdfSafeRows(tableBody),
      headStyles: { fillColor: [0, 24, 69] },
      styles: { fontSize: 9 },
    });

    const finalY = doc.lastAutoTable.finalY + 10;
    doc.setFontSize(11);
    doc.setFont(undefined, "bold");
    doc.text("Summary", 14, finalY);

    doc.setFont(undefined, "normal");
    doc.setFontSize(10);
    [
      `Total Students: ${total}`,
      `Present: ${presentCount}`,
      `Late: ${lateCount}`,
      `Left Early: ${leftEarlyCount}`,
      `Absent: ${absentCount}`,
    ].forEach((line, i) => doc.text(line, 14, finalY + 7 + i * 6));

    doc.save(`${filenameBase}.pdf`);
  };

  const handleExportExcel = () => {
    const rows = [
      ["O'Guru Online"],
      [`Subject: ${classInfo.subject || "—"}`],
      [`Grade: ${classInfo.grade || "—"}`],
      [`Class Type: ${classInfo.classType || "—"}`],
      [`Teacher: ${classInfo.teacherName || "—"}`],
      [`Date: ${formatDateForFilename(classInfo.date)}`],
      [],
      tableHead,
      ...tableBody,
      [],
      ["Total Students", total],
      ["Present", presentCount],
      ["Late", lateCount],
      ["Left Early", leftEarlyCount],
      ["Absent", absentCount],
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(rows);

    // Auto-size columns to their widest cell.
    const colWidths = [];
    rows.forEach((row) => {
      row.forEach((cell, i) => {
        const len = String(cell ?? "").length;
        colWidths[i] = Math.max(colWidths[i] || 10, len + 2);
      });
    });
    worksheet["!cols"] = colWidths.map((w) => ({ wch: w }));

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Attendance");

    XLSX.writeFile(workbook, `${filenameBase}.xlsx`);
  };

  const SummaryCard = ({ icon, iconBg, iconColor, value, label }) => (
    <div className="col-6 col-md-3">
      <div
        className="og-att-summary-card"
        style={{
          background: BRAND.white,
          border: `1px solid ${BRAND.line}`,
          borderRadius: 18,
          padding: "18px 20px",
          height: "100%",
          display: "flex",
          alignItems: "center",
          gap: 14,
          transition: "transform 0.18s ease, box-shadow 0.18s ease",
          boxShadow: "0 2px 10px rgba(10,22,40,0.04)",
        }}
      >
        <div
          className="d-flex align-items-center justify-content-center flex-shrink-0"
          style={{ width: 48, height: 48, borderRadius: 14, background: iconBg, color: iconColor }}
        >
          {icon}
        </div>
        <div>
          <div style={{ fontFamily: "'Fraunces', serif", fontWeight: 600, fontSize: 25, lineHeight: 1, color: BRAND.ink }}>
            {value}
          </div>
          <div style={{ color: BRAND.slate, fontSize: 12.5, marginTop: 4, fontFamily: "'Inter', sans-serif" }}>
            {label}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="d-flex" style={{ minHeight: "100vh" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@600&display=swap');
        .og-att-summary-card:hover { transform: translateY(-3px); box-shadow: 0 12px 26px rgba(10,22,40,0.08) !important; }
        .og-att-back:hover { background: ${BRAND.navy}0d !important; border-color: ${BRAND.navy} !important; color: ${BRAND.navy} !important; }
        .og-att-search { transition: border-color 0.18s ease, box-shadow 0.18s ease; }
        .og-att-row:hover { background: #FBFCFE; }
        .og-att-reconnect:hover { opacity: 0.85; }
        .og-att-chev { transition: transform 0.2s ease; }
      `}</style>

      <TeacherSidebar />

      <div className="flex-grow-1" style={{ background: BRAND.bg, minHeight: "100vh" }}>
        <TeacherTopNavbar title="Class Attendance" />

        <div className="container-fluid p-4">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
            <button
              type="button"
              className="og-att-back d-inline-flex align-items-center gap-2"
              onClick={() => navigate("/teacher-classes")}
              style={{
                background: BRAND.white,
                border: `1px solid ${BRAND.line}`,
                borderRadius: 999,
                padding: "8px 16px",
                fontSize: 13.5,
                fontWeight: 600,
                color: BRAND.slate,
                cursor: "pointer",
                transition: "background 0.18s ease, border-color 0.18s ease, color 0.18s ease",
              }}
            >
              <ArrowLeft size={14} /> Back to My Classes
            </button>

            <div className="d-flex gap-2">
              <button
                type="button"
                className="btn btn-outline-danger btn-sm d-inline-flex align-items-center gap-2"
                disabled={records.length === 0}
                onClick={handleExportPDF}
              >
                📄 Export PDF
              </button>
              <button
                type="button"
                className="btn btn-outline-success btn-sm d-inline-flex align-items-center gap-2"
                disabled={records.length === 0}
                onClick={handleExportExcel}
              >
                📊 Export Excel
              </button>
            </div>
          </div>

          {loading ? (
            <div className="text-center py-5">
              <div
                style={{
                  width: 36,
                  height: 36,
                  margin: "0 auto 16px",
                  borderRadius: "50%",
                  border: `3px solid ${BRAND.line}`,
                  borderTopColor: BRAND.orange,
                  animation: "og-att-spin 0.8s linear infinite",
                }}
              />
              <style>{`@keyframes og-att-spin { to { transform: rotate(360deg); } }`}</style>
              <p className="mb-0" style={{ color: BRAND.slate, fontFamily: "'Inter', sans-serif" }}>
                Loading attendance...
              </p>
            </div>
          ) : error ? (
            <div
              className="d-flex align-items-center gap-2"
              role="alert"
              style={{
                background: "rgba(220,53,69,0.08)",
                border: "1px solid rgba(220,53,69,0.25)",
                color: BRAND.danger,
                borderRadius: 14,
                padding: "14px 16px",
                fontFamily: "'Inter', sans-serif",
                fontSize: 14,
              }}
            >
              <ExclamationTriangleFill size={16} />
              <span>{error}</span>
            </div>
          ) : (
            <>
              {/* summary cards */}
              <div className="row g-3 mb-4">
                <SummaryCard
                  icon={<PeopleFill size={20} />}
                  iconBg="rgba(0,24,69,0.08)"
                  iconColor={BRAND.navy}
                  value={total}
                  label="Total Students"
                />
                <SummaryCard
                  icon={<CheckCircleFill size={20} />}
                  iconBg="rgba(22,163,74,0.14)"
                  iconColor={BRAND.success}
                  value={presentCount}
                  label="Present"
                />
                <SummaryCard
                  icon={<ClockHistory size={20} />}
                  iconBg="rgba(255,146,4,0.14)"
                  iconColor={BRAND.orange}
                  value={lateCount}
                  label="Late"
                />
                <SummaryCard
                  icon={<ExclamationTriangleFill size={20} />}
                  iconBg="rgba(220,53,69,0.12)"
                  iconColor={BRAND.danger}
                  value={leftEarlyCount}
                  label="Left Early"
                />
              </div>

              {/* table card */}
              <div
                style={{
                  background: BRAND.white,
                  border: `1px solid ${BRAND.line}`,
                  borderRadius: 20,
                  boxShadow: "0 2px 10px rgba(10,22,40,0.04)",
                }}
              >
                <div style={{ padding: "22px 24px" }}>
                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                    <h5
                      className="mb-0"
                      style={{ fontFamily: "'Fraunces', serif", fontWeight: 600, fontSize: 19, color: BRAND.ink }}
                    >
                      Students
                    </h5>
                    <div
                      className="og-att-search d-flex align-items-center"
                      style={{
                        maxWidth: 280,
                        width: "100%",
                        border: `1.5px solid ${searchFocused ? BRAND.orange : BRAND.line}`,
                        borderRadius: 12,
                        padding: "8px 12px",
                        gap: 8,
                        boxShadow: searchFocused ? "0 0 0 3px rgba(255,146,4,0.12)" : "none",
                      }}
                    >
                      <Search size={14} color={BRAND.slateLight} />
                      <input
                        type="text"
                        placeholder="Search by student name..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onFocus={() => setSearchFocused(true)}
                        onBlur={() => setSearchFocused(false)}
                        style={{
                          border: "none",
                          outline: "none",
                          fontSize: 13.5,
                          fontFamily: "'Inter', sans-serif",
                          width: "100%",
                          color: BRAND.ink,
                        }}
                      />
                    </div>
                  </div>

                  {records.length === 0 ? (
                    <div className="text-center py-5">
                      <PeopleFill size={34} className="mb-3" style={{ opacity: 0.35, color: BRAND.slate }} />
                      <p className="mb-0" style={{ color: BRAND.slate, fontFamily: "'Inter', sans-serif" }}>
                        No attendance records for this class yet.
                      </p>
                    </div>
                  ) : visible.length === 0 ? (
                    <div className="text-center py-4">
                      <p className="mb-0" style={{ color: BRAND.slate, fontFamily: "'Inter', sans-serif" }}>
                        No students match "{search}".
                      </p>
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table align-middle mb-0">
                        <thead>
                          <tr>
                            {["Student Name", "Status", "Payment Status", "Join Time", "Leave Time", "Duration (minutes)", "Rejoined"].map((h) => (
                              <th
                                key={h}
                                style={{
                                  fontFamily: "'IBM Plex Mono', monospace",
                                  fontSize: 10.5,
                                  letterSpacing: "0.08em",
                                  textTransform: "uppercase",
                                  color: BRAND.slateLight,
                                  fontWeight: 600,
                                  borderBottom: `1px solid ${BRAND.line}`,
                                  paddingBottom: 12,
                                }}
                              >
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {visible.map((r) => {
                            const rowKey = r.studentId || `${r.studentName}-${r.joinTime}`;
                            const reconnectCount = r.reconnectCount || 0;
                            const isExpanded = expandedStudentId === rowKey;

                            return (
                              <React.Fragment key={rowKey}>
                                <tr className="og-att-row" style={{ borderBottom: `1px solid ${BRAND.line}` }}>
                                  <td
                                    style={{
                                      fontWeight: 700,
                                      color: BRAND.ink,
                                      fontFamily: "'Inter', sans-serif",
                                      padding: "14px 8px",
                                    }}
                                  >
                                    {r.studentName || "Unknown"}
                                  </td>
                                  <td><StatusBadge status={r.status} /></td>
                                  <td>
                                    <span
                                      className={getPaymentStatusBadge(paymentStatusMap[r.studentId]?.status).badgeClass}
                                      style={{ fontSize: "10.5px" }}
                                    >
                                      {getPaymentStatusBadge(paymentStatusMap[r.studentId]?.status).label}
                                    </span>
                                  </td>
                                  <td style={{ color: BRAND.slate, fontFamily: "'Inter', sans-serif", fontSize: 13.5 }}>
                                    {formatTime(r.joinTime)}
                                  </td>
                                  <td style={{ color: BRAND.slate, fontFamily: "'Inter', sans-serif", fontSize: 13.5 }}>
                                    {formatTime(r.leaveTime)}
                                  </td>
                                  <td style={{ color: BRAND.slate, fontFamily: "'Inter', sans-serif", fontSize: 13.5 }}>
                                    {r.durationMinutes ?? "—"}
                                  </td>
                                  <td>
                                    {reconnectCount > 0 && (
                                      <button
                                        type="button"
                                        className="og-att-reconnect d-inline-flex align-items-center gap-1"
                                        style={{
                                          background: "rgba(0,24,69,0.08)",
                                          color: BRAND.navy,
                                          border: "none",
                                          borderRadius: 999,
                                          padding: "5px 10px",
                                          fontSize: 12,
                                          fontWeight: 700,
                                          cursor: "pointer",
                                          fontFamily: "'Inter', sans-serif",
                                        }}
                                        aria-expanded={isExpanded}
                                        onClick={() => toggleTimeline(rowKey)}
                                      >
                                        <ArrowRepeat size={11} /> {reconnectCount}
                                        <ChevronDown
                                          size={10}
                                          className="og-att-chev"
                                          style={{ transform: isExpanded ? "rotate(180deg)" : "rotate(0deg)" }}
                                        />
                                      </button>
                                    )}
                                  </td>
                                </tr>

                                {reconnectCount > 0 && (
                                  <tr>
                                    <td colSpan={6} className="p-0 border-0">
                                      <div className={`collapse ${isExpanded ? "show" : ""}`}>
                                        <div
                                          style={{
                                            background: BRAND.bg,
                                            border: `1px solid ${BRAND.line}`,
                                            borderRadius: 16,
                                            padding: 18,
                                            margin: "8px 8px 16px",
                                          }}
                                        >
                                          <div
                                            className="fw-bold mb-3"
                                            style={{ fontFamily: "'Inter', sans-serif", fontSize: 13.5, color: BRAND.ink }}
                                          >
                                            Attendance Timeline
                                          </div>

                                          {(r.attendanceHistory || []).map((h, i) => (
                                            <div
                                              key={i}
                                              className={i > 0 ? "mt-3 pt-3" : ""}
                                              style={i > 0 ? { borderTop: `1px solid ${BRAND.line}` } : undefined}
                                            >
                                              <div
                                                style={{
                                                  display: "flex",
                                                  alignItems: "center",
                                                  gap: 8,
                                                  fontWeight: 700,
                                                  fontSize: 13,
                                                  color: BRAND.navy,
                                                  marginBottom: 10,
                                                  fontFamily: "'Inter', sans-serif",
                                                }}
                                              >
                                                <span
                                                  style={{
                                                    width: 7,
                                                    height: 7,
                                                    borderRadius: "50%",
                                                    background: BRAND.orange,
                                                    flexShrink: 0,
                                                  }}
                                                />
                                                Session {i + 1}{i > 0 ? " (Rejoined)" : ""}
                                              </div>
                                              <div className="row g-2">
                                                <div className="col-6 col-md-4">
                                                  <div style={{ color: BRAND.slateLight, fontSize: 11.5, fontFamily: "'Inter', sans-serif" }}>
                                                    Join Time
                                                  </div>
                                                  <div style={{ fontWeight: 700, fontSize: 13.5, color: BRAND.ink, fontFamily: "'Inter', sans-serif" }}>
                                                    {formatTimeOnly(h.joinTime)}
                                                  </div>
                                                </div>
                                                <div className="col-6 col-md-4">
                                                  <div style={{ color: BRAND.slateLight, fontSize: 11.5, fontFamily: "'Inter', sans-serif" }}>
                                                    Leave Time
                                                  </div>
                                                  <div style={{ fontWeight: 700, fontSize: 13.5, color: BRAND.ink, fontFamily: "'Inter', sans-serif" }}>
                                                    {formatTimeOnly(h.leaveTime)}
                                                  </div>
                                                </div>
                                                <div className="col-6 col-md-4">
                                                  <div style={{ color: BRAND.slateLight, fontSize: 11.5, fontFamily: "'Inter', sans-serif" }}>
                                                    Duration
                                                  </div>
                                                  <div style={{ fontWeight: 700, fontSize: 13.5, color: BRAND.ink, fontFamily: "'Inter', sans-serif" }}>
                                                    {h.durationMinutes != null ? `${h.durationMinutes} min` : "—"}
                                                  </div>
                                                </div>
                                              </div>
                                            </div>
                                          ))}

                                          <hr style={{ borderColor: BRAND.line }} />

                                          <div
                                            className="fw-bold mb-2"
                                            style={{ fontSize: 13, color: BRAND.ink, fontFamily: "'Inter', sans-serif" }}
                                          >
                                            Summary
                                          </div>
                                          <div className="row g-2">
                                            <div className="col-6 col-md-4">
                                              <div style={{ color: BRAND.slateLight, fontSize: 11.5, fontFamily: "'Inter', sans-serif" }}>
                                                Total Duration
                                              </div>
                                              <div style={{ fontWeight: 700, fontSize: 13.5, color: BRAND.ink, fontFamily: "'Inter', sans-serif" }}>
                                                {r.durationMinutes != null ? `${r.durationMinutes} min` : "—"}
                                              </div>
                                            </div>
                                            <div className="col-6 col-md-4">
                                              <div style={{ color: BRAND.slateLight, fontSize: 11.5, fontFamily: "'Inter', sans-serif" }}>
                                                Reconnects
                                              </div>
                                              <div style={{ fontWeight: 700, fontSize: 13.5, color: BRAND.ink, fontFamily: "'Inter', sans-serif" }}>
                                                {reconnectCount}
                                              </div>
                                            </div>
                                            <div className="col-6 col-md-4">
                                              <div style={{ color: BRAND.slateLight, fontSize: 11.5, fontFamily: "'Inter', sans-serif" }}>
                                                Final Status
                                              </div>
                                              <div><StatusBadge status={r.status} /></div>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    </td>
                                  </tr>
                                )}
                              </React.Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default TeacherAttendance;