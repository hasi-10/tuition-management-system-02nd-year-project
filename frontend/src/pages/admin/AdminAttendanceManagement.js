import React, { useState, useEffect } from "react";
import axios from "axios";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
} from "chart.js";
import { Line, Doughnut, Bar } from "react-chartjs-2";
import {
  ExclamationTriangleFill,
  CollectionPlayFill,
  ClipboardDataFill,
  CheckCircleFill,
  ClockHistory,
  XCircleFill,
  FunnelFill,
  Search,
  EyeFill,
  ArrowRepeat,
  FileEarmarkPdfFill,
  FileEarmarkSpreadsheetFill,
  ChevronDown,
  XLg,
} from "react-bootstrap-icons";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import logo from "../../assets/image-removebg-preview.png";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend);

const AT_RISK_THRESHOLD = 75;

const COLORS = {
  navy: "#001845",
  navyDeep: "#000d29",
  primary: "#FF9204",
  primaryDeep: "#d97600",
  success: "#16a34a",
  danger: "#dc3545",
  secondary: "#6c757d",
  bg: "#F8FAFC",
  ink: "#141a2b",
  slate: "#5b6478",
  slateLight: "#8b94a8",
  line: "#e5e9f0",
};

// Status -> badge colors + icon, matching the Teacher Attendance page's
// convention (Present green / Late orange / Left Early red / Absent gray).
const STATUS_META = {
  Present: { bg: "rgba(22,163,74,0.14)", color: COLORS.success, Icon: CheckCircleFill },
  Late: { bg: "rgba(255,146,4,0.16)", color: COLORS.primary, Icon: ClockHistory },
  "Left Early": { bg: "rgba(220,53,69,0.12)", color: COLORS.danger, Icon: ExclamationTriangleFill },
  Absent: { bg: "rgba(108,117,125,0.14)", color: COLORS.secondary, Icon: XCircleFill },
};

const STATUS_FILTER_OPTIONS = ["All", "Present", "Late", "Left Early", "Absent"];

const AVATAR_PALETTE = [COLORS.navy, COLORS.primary, "#6366f1", COLORS.success, "#0ea5b7"];

function getInitials(name) {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  const initials = parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || "").join("");
  return initials || "?";
}

function getAvatarColor(name) {
  if (!name) return COLORS.slate;
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

function Avatar({ name, size = 32 }) {
  const color = getAvatarColor(name);
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: `${color}1f`,
        color,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 700,
        fontSize: size * 0.36,
        flexShrink: 0,
      }}
    >
      {getInitials(name)}
    </div>
  );
}

function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.Absent;
  const { Icon } = meta;
  return (
    <span
      className="d-inline-flex align-items-center gap-1"
      style={{
        background: meta.bg,
        color: meta.color,
        fontWeight: 700,
        fontSize: 11.5,
        padding: "5px 11px",
        borderRadius: 999,
      }}
    >
      <Icon size={10} /> {status}
    </span>
  );
}

function SkeletonBlock({ height = 80, radius = 16, style = {} }) {
  return <div className="og-att-skeleton" style={{ height, borderRadius: radius, width: "100%", ...style }} />;
}

const emptyData = {
  summary: { totalClasses: 0, totalRecords: 0, avgAttendancePct: 0, present: 0, late: 0, leftEarly: 0, absent: 0 },
  records: [],
  statusDistribution: { Present: 0, Late: 0, "Left Early": 0, Absent: 0 },
  monthlyTrend: [],
  gradeAttendance: [],
  lowAttendance: [],
  filterOptions: { teachers: [], subjects: [], grades: [], classTypes: [] },
};

const emptyFilters = {
  teacherId: "",
  subject: "",
  grade: "",
  classType: "",
  month: "",
  date: "",
  status: "",
  sessionId: "",
};

// "08:00" (24h) -> "8:00 AM" — used to label the "Scheduled Class"
// dropdown like a real timetable entry.
function formatTime12h(hhmm) {
  if (!hhmm) return "—";
  const [hStr, mStr] = hhmm.split(":");
  let h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return hhmm;
  const period = h >= 12 ? "PM" : "AM";
  h = h % 12;
  if (h === 0) h = 12;
  return `${h}:${mStr} ${period}`;
}

function formatDateTime(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Plain time only (no date) — used inside the modal's Attendance History /
// Summary sections, where the class date is already shown once above.
function formatTimeOnly(value) {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
}

function formatDateOnly(value) {
  if (!value) return "—";
  const d = new Date(value);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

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

// ================= SHARED STYLE HELPERS =================
const cardStyle = {
  background: "#ffffff",
  border: `1px solid ${COLORS.line}`,
  borderRadius: 20,
  boxShadow: "0 2px 10px rgba(10,22,40,0.04)",
};

const cardTitleStyle = {
  fontWeight: 600,
  fontSize: 16,
  color: COLORS.ink,
};

const labelStyle = {
  fontSize: 10.5,
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  color: COLORS.slateLight,
};

const inputStyle = {
  fontSize: 13,
  borderRadius: 10,
  border: `1px solid ${COLORS.line}`,
};

function AdminAttendanceManagement() {
  const [data, setData] = useState(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState(emptyFilters);
  const [search, setSearch] = useState("");
  // Purely presentational — expands/collapses the secondary filter fields
  // below the quick status pills. Doesn't affect what gets fetched.
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  // Either { mode: "record", record } (from the table's View Details) or
  // { mode: "student", studentId, studentName, rows } (from Low Attendance).
  const [modalData, setModalData] = useState(null);

  // Options for the "Scheduled Class" dropdown — real ClassSession
  // occurrences matching the current Teacher/Subject/Grade/Class Type/Date,
  // timetable-style.
  const [scheduledClasses, setScheduledClasses] = useState([]);
  const [loadingScheduledClasses, setLoadingScheduledClasses] = useState(false);

  // Cascading Subject/Grade/Class Type option lists — each scoped by
  // whichever levels above it are already selected (Teacher -> Subject ->
  // Grade -> Class Type). filterOptions.teachers (below) stays the one
  // always-unfiltered list, since Teacher is the top of the chain.
  const [courseFilterOptions, setCourseFilterOptions] = useState({ subjects: [], grades: [], classTypes: [] });

  useEffect(() => {
    loadAttendance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  // Reloads whenever a level above changes: Teacher -> Subjects, Subject ->
  // Grades, Grade -> Class Types.
  useEffect(() => {
    const loadCourseFilterOptions = async () => {
      try {
        const params = {};
        if (filters.teacherId) params.teacherId = filters.teacherId;
        if (filters.subject) params.subject = filters.subject;
        if (filters.grade) params.grade = filters.grade;
        const res = await axios.get("http://localhost:5000/api/sessions/course-filter-options", { params });
        setCourseFilterOptions(res.data?.data || { subjects: [], grades: [], classTypes: [] });
      } catch (err) {
        console.log(err);
        setCourseFilterOptions({ subjects: [], grades: [], classTypes: [] });
      }
    };
    loadCourseFilterOptions();
  }, [filters.teacherId, filters.subject, filters.grade]);

  // Refreshes whenever the scoping filters change — pick a date (and
  // optionally narrow by teacher/subject/grade/class type) and see
  // exactly what's on it, across all teachers if no Teacher is selected.
  useEffect(() => {
    if (!filters.date) {
      setScheduledClasses([]);
      return;
    }
    const loadScheduledClasses = async () => {
      setLoadingScheduledClasses(true);
      try {
        const params = { date: filters.date };
        if (filters.teacherId) params.teacherId = filters.teacherId;
        if (filters.subject) params.subject = filters.subject;
        if (filters.grade) params.grade = filters.grade;
        if (filters.classType) params.classType = filters.classType;
        const res = await axios.get("http://localhost:5000/api/sessions/filter", { params });
        setScheduledClasses(res.data?.data || []);
      } catch (err) {
        console.log(err);
        setScheduledClasses([]);
      } finally {
        setLoadingScheduledClasses(false);
      }
    };
    loadScheduledClasses();
  }, [filters.teacherId, filters.subject, filters.grade, filters.classType, filters.date]);

  const loadAttendance = async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (filters.teacherId) params.teacherId = filters.teacherId;
      if (filters.subject) params.subject = filters.subject;
      if (filters.grade) params.grade = filters.grade;
      if (filters.classType) params.classType = filters.classType;
      if (filters.status) params.status = filters.status;
      if (filters.date) {
        params.date = filters.date;
      } else if (filters.month) {
        params.month = filters.month;
      }
      if (filters.sessionId) params.sessionId = filters.sessionId;

      const res = await axios.get("http://localhost:5000/api/admin-attendance", { params });
      setData(res.data?.data || emptyData);
    } catch (err) {
      console.log(err);
      setError(err.response?.data?.message || "Unable to load attendance right now. Please try again.");
      setData(emptyData);
    } finally {
      setLoading(false);
    }
  };

  const updateFilter = (key, value) => {
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      // Month (a whole month) and Date (one specific day) are mutually
      // exclusive on the backend — picking one clears the other so
      // there's no ambiguity about which scope applies.
      if (key === "month" && value) next.date = "";
      if (key === "date" && value) next.month = "";

      // Cascading reset: Teacher -> Subject -> Grade -> Class Type -> Date
      // -> Scheduled Class. Changing a level clears every level below it,
      // since a lower selection may no longer be valid (or even exist)
      // once the level above it changes — the now-empty dropdowns refresh
      // from the scoped course-filter-options / scheduled-classes calls
      // above and the admin re-picks from the new list.
      if (key === "teacherId") {
        next.subject = "";
        next.grade = "";
        next.classType = "";
        next.sessionId = "";
      } else if (key === "subject") {
        next.grade = "";
        next.classType = "";
        next.sessionId = "";
      } else if (key === "grade") {
        next.classType = "";
        next.sessionId = "";
      } else if (key === "classType" || key === "date" || key === "month") {
        next.sessionId = "";
      }
      return next;
    });
  };

  const clearFilters = () => setFilters(emptyFilters);
  const hasActiveFilters =
    filters.teacherId ||
    filters.subject ||
    filters.grade ||
    filters.classType ||
    filters.month ||
    filters.date ||
    filters.status ||
    filters.sessionId;

  const { summary, records, statusDistribution, monthlyTrend, gradeAttendance, lowAttendance, filterOptions } = data;

  // Search is display-only (doesn't refetch) — mirrors the Teacher
  // Attendance page's search box, which narrows what's shown without
  // touching the export/summary data.
  const visibleRecords = records.filter((r) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      (r.studentName || "").toLowerCase().includes(q) ||
      (r.teacherName || "").toLowerCase().includes(q) ||
      (r.subject || "").toLowerCase().includes(q)
    );
  });

  // The big aggregated payload (data.records) is only as fresh as the last
  // time filters changed — a student can join/leave/reconnect any time
  // after that fetch, so relying on the embedded snapshot here can show
  // stale attendanceHistory/reconnectCount/leaveTime. Instead, re-fetch
  // this one session live from the exact same endpoint + controller the
  // Teacher Attendance page uses (getClassAttendance), and use its data
  // for the join/leave/duration/status/history fields — the aggregated
  // record is kept only as an immediate placeholder and for the
  // student/teacher/course display fields that endpoint doesn't return.
  const openRecordDetails = async (record) => {
    setModalData({ mode: "record", record, refreshing: true });
    try {
      const res = await axios.get(`http://localhost:5000/api/attendance/class/${record.sessionId}`);
      const live = (res.data?.data || []).find((r) => r.studentId === record.studentId);
      setModalData({
        mode: "record",
        record: live
          ? {
              ...record,
              joinTime: live.joinTime,
              leaveTime: live.leaveTime,
              durationMinutes: live.durationMinutes,
              status: live.status,
              reconnectCount: live.reconnectCount || 0,
              attendanceHistory: live.attendanceHistory || [],
            }
          : record,
        refreshing: false,
      });
    } catch (err) {
      console.log(err);
      // Fall back to the aggregated snapshot rather than blocking the modal.
      setModalData({ mode: "record", record, refreshing: false });
    }
  };

  const openStudentHistory = (entry) => {
    const rows = records.filter(
      (r) =>
        r.studentId === entry.studentId &&
        r.subject === entry.subject &&
        r.grade === entry.grade &&
        r.classType === entry.classType
    );
    setModalData({ mode: "student", studentId: entry.studentId, studentName: entry.studentName, rows });
  };

  // ================= CHART DATA =================
  const statusChartData = {
    labels: ["Present", "Late", "Left Early", "Absent"],
    datasets: [
      {
        data: [statusDistribution.Present, statusDistribution.Late, statusDistribution["Left Early"], statusDistribution.Absent],
        backgroundColor: [COLORS.success, COLORS.primary, COLORS.danger, COLORS.secondary],
        borderWidth: 0,
      },
    ],
  };

  const monthlyChartData = {
    labels: monthlyTrend.map((m) => m.month),
    datasets: [
      {
        label: "Attendance %",
        data: monthlyTrend.map((m) => m.attendancePct),
        borderColor: COLORS.primary,
        backgroundColor: "rgba(255,146,4,0.15)",
        tension: 0.3,
        fill: true,
      },
    ],
  };

  const gradeChartData = {
    labels: gradeAttendance.map((g) => g.grade),
    datasets: [
      {
        label: "Attendance %",
        data: gradeAttendance.map((g) => g.attendancePct),
        backgroundColor: COLORS.navy,
        borderRadius: 4,
      },
    ],
  };

  const lineBarOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: { y: { beginAtZero: true, max: 100, ticks: { callback: (v) => `${v}%` } } },
  };

  const doughnutOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: "bottom" } },
  };

  // ================= EXPORTS (reuses the Teacher Attendance export logic,
  // adapted with a Teacher column, and always exports the current
  // structured-filter result set — not the free-text search) =================
  const exportRows = [...records].sort((a, b) => (a.studentName || "").localeCompare(b.studentName || ""));
  const tableHead = ["Student Name", "Teacher", "Subject", "Grade", "Class Type", "Join Time", "Leave Time", "Duration", "Status", "Reconnects"];
  const tableBody = exportRows.map((r) => [
    r.studentName || "Unknown",
    r.teacherName || "—",
    r.subject || "—",
    r.grade || "—",
    r.classType || "—",
    formatDateTime(r.joinTime),
    formatDateTime(r.leaveTime),
    r.durationMinutes != null ? `${r.durationMinutes} min` : "—",
    r.status,
    String(r.reconnectCount || 0),
  ]);
  const filenameBase = `AdminAttendance_${formatDateOnly(new Date())}`;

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
    doc.text("Attendance Management Report", 38, 23);
    doc.text(`Generated: ${formatDateOnly(new Date())}`, 38, 29);

    autoTable(doc, {
      startY: 36,
      head: [tableHead],
      body: tableBody,
      headStyles: { fillColor: [0, 24, 69] },
      styles: { fontSize: 8 },
    });

    const finalY = doc.lastAutoTable.finalY + 10;
    doc.setFontSize(11);
    doc.setFont(undefined, "bold");
    doc.text("Summary", 14, finalY);

    doc.setFont(undefined, "normal");
    doc.setFontSize(10);
    [
      `Total Classes: ${summary.totalClasses}`,
      `Total Attendance Records: ${summary.totalRecords}`,
      `Present: ${summary.present}`,
      `Late: ${summary.late}`,
      `Left Early: ${summary.leftEarly}`,
      `Absent: ${summary.absent}`,
    ].forEach((line, i) => doc.text(line, 14, finalY + 7 + i * 6));

    doc.save(`${filenameBase}.pdf`);
  };

  const handleExportExcel = () => {
    const rows = [
      ["O'Guru Online"],
      ["Attendance Management Report"],
      [`Generated: ${formatDateOnly(new Date())}`],
      [],
      tableHead,
      ...tableBody,
      [],
      ["Total Classes", summary.totalClasses],
      ["Total Attendance Records", summary.totalRecords],
      ["Present", summary.present],
      ["Late", summary.late],
      ["Left Early", summary.leftEarly],
      ["Absent", summary.absent],
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(rows);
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

  // ---- status breakdown segments (modern KPI strip) ----
  const totalForBar = summary.totalRecords || 0;
  const pctOfTotal = (n) => (totalForBar ? (n / totalForBar) * 100 : 0);
  const breakdownSegments = [
    { label: "Present", value: summary.present, color: COLORS.success },
    { label: "Late", value: summary.late, color: COLORS.primary },
    { label: "Left Early", value: summary.leftEarly, color: COLORS.danger },
    { label: "Absent", value: summary.absent, color: COLORS.secondary },
  ];
  const avgPct = summary.avgAttendancePct || 0;
  const ringR = 21;
  const ringC = 2 * Math.PI * ringR;

  return (
    <div className="d-flex" style={{ minHeight: "100vh" }}>
      <style>{`
        @keyframes og-att-fadeup { from { opacity:0; transform: translateY(10px);} to { opacity:1; transform:translateY(0);} }
        @keyframes og-att-shimmer { 0%{ background-position: 100% 0; } 100%{ background-position: 0 0; } }
        @keyframes og-att-pulse { 0%,100%{ opacity:1; } 50%{ opacity:0.35; } }
        .og-att-skeleton{ background: linear-gradient(100deg, #eef1f5 30%, #f7f9fb 45%, #eef1f5 60%); background-size: 200% 100%; animation: og-att-shimmer 1.3s ease-in-out infinite; }
        .og-att-fadein{ animation: og-att-fadeup 0.35s ease-out both; }
        .og-att-summary-card{ transition: transform 0.18s ease, box-shadow 0.18s ease; }
        .og-att-summary-card:hover{ transform: translateY(-3px); box-shadow: 0 14px 28px rgba(10,22,40,0.09) !important; }
        .og-att-row{ transition: background 0.12s ease; }
        .og-att-row:hover{ background:#FBFCFE; }
        .og-att-row .og-att-viewbtn{ opacity: 0; transition: opacity 0.15s ease, background 0.15s ease, color 0.15s ease; }
        .og-att-row:hover .og-att-viewbtn{ opacity: 1; }
        .og-risk-card{ transition: background 0.15s ease, transform 0.15s ease; cursor:pointer; }
        .og-risk-card:hover{ background: rgba(220,53,69,0.045); transform: translateX(2px); }
        .og-att-export-pdf{ background:#fff; border:1px solid rgba(220,53,69,0.35); color:${COLORS.danger}; }
        .og-att-export-pdf:hover:not(:disabled){ background: rgba(220,53,69,0.08); }
        .og-att-export-xls{ background:#fff; border:1px solid rgba(22,163,74,0.35); color:${COLORS.success}; }
        .og-att-export-xls:hover:not(:disabled){ background: rgba(22,163,74,0.08); }
        .og-att-clear:hover{ text-decoration: underline; }
        .og-att-viewbtn:hover{ background:${COLORS.navy}; color:#fff !important; border-color:${COLORS.navy} !important; }
        .og-att-modal-close:hover{ background: rgba(255,146,4,0.14); color:${COLORS.primaryDeep} !important; }
        .og-att-pill{ transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease; }
        .og-att-pill:hover{ border-color:${COLORS.primary} !important; }
        .og-att-more-toggle{ transition: background 0.15s ease; }
        .og-att-more-toggle:hover{ background: rgba(0,24,69,0.06) !important; }
        .og-att-chev{ transition: transform 0.2s ease; }
        .og-att-live-dot{ animation: og-att-pulse 1.4s ease-in-out infinite; }
        @keyframes og-att-spin { to { transform: rotate(360deg); } }
      `}</style>

      <AdminSidebar />

      <div className="flex-grow-1" style={{ background: COLORS.bg, minHeight: "100vh" }}>
        <AdminTopNavbar title="Attendance Management" subtitle="View, filter, search and export attendance across all teachers" />

        <div className="container-fluid p-4">
          {/* Filters */}
          <div style={{ ...cardStyle, marginBottom: 22 }}>
            <div style={{ padding: "18px 22px" }}>
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <div className="d-flex align-items-center gap-2">
                  <div
                    className="d-flex align-items-center justify-content-center flex-shrink-0"
                    style={{ width: 30, height: 30, borderRadius: 9, background: "rgba(0,24,69,0.08)", color: COLORS.navy }}
                  >
                    <FunnelFill size={13} />
                  </div>
                  <h6 className="mb-0" style={cardTitleStyle}>Filters</h6>
                </div>

                <div className="d-flex align-items-center gap-2 flex-wrap">
                  {hasActiveFilters && (
                    <button
                      type="button"
                      className="og-att-clear"
                      onClick={clearFilters}
                      style={{
                        background: "none",
                        border: "none",
                        padding: 0,
                        fontSize: 12.5,
                        fontWeight: 700,
                        color: COLORS.primaryDeep,
                        cursor: "pointer",
                        }}
                    >
                      Clear filters
                    </button>
                  )}
                  <button
                    type="button"
                    className="og-att-more-toggle d-inline-flex align-items-center gap-2"
                    onClick={() => setShowMoreFilters((v) => !v)}
                    style={{
                      background: showMoreFilters ? "rgba(0,24,69,0.06)" : "#fff",
                      border: `1px solid ${COLORS.line}`,
                      borderRadius: 999,
                      padding: "7px 14px",
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: COLORS.navy,
                      cursor: "pointer",
                      }}
                  >
                    <FunnelFill size={12} /> More filters
                    <ChevronDown size={11} className="og-att-chev" style={{ transform: showMoreFilters ? "rotate(180deg)" : "rotate(0deg)" }} />
                  </button>
                </div>
              </div>

              {/* quick status pills */}
              <div className="d-flex flex-wrap gap-2 mb-1">
                {STATUS_FILTER_OPTIONS.map((opt) => {
                  const value = opt === "All" ? "" : opt;
                  const active = filters.status === value;
                  const meta = STATUS_META[opt];
                  return (
                    <button
                      key={opt}
                      type="button"
                      className="og-att-pill"
                      onClick={() => updateFilter("status", value)}
                      style={{
                        background: active ? (meta ? meta.bg : "rgba(0,24,69,0.08)") : "#fff",
                        color: active ? (meta ? meta.color : COLORS.navy) : COLORS.slate,
                        border: `1.5px solid ${active ? "transparent" : COLORS.line}`,
                        borderRadius: 999,
                        padding: "7px 15px",
                        fontSize: 12.5,
                        fontWeight: 700,
                        cursor: "pointer",
                        }}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {showMoreFilters && (
                <div className="og-att-fadein row g-3 align-items-end mt-2 pt-3" style={{ borderTop: `1px solid ${COLORS.line}` }}>
                  <div className="col-6 col-md-3 col-lg-2">
                    <label className="mb-1 d-block" style={labelStyle}>Teacher</label>
                    <select className="form-select form-select-sm" style={inputStyle} value={filters.teacherId} onChange={(e) => updateFilter("teacherId", e.target.value)}>
                      <option value="">All</option>
                      {filterOptions.teachers.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-6 col-md-3 col-lg-2">
                    <label className="mb-1 d-block" style={labelStyle}>Subject</label>
                    <select className="form-select form-select-sm" style={inputStyle} value={filters.subject} onChange={(e) => updateFilter("subject", e.target.value)}>
                      <option value="">All</option>
                      {courseFilterOptions.subjects.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-6 col-md-3 col-lg-2">
                    <label className="mb-1 d-block" style={labelStyle}>Grade</label>
                    <select className="form-select form-select-sm" style={inputStyle} value={filters.grade} onChange={(e) => updateFilter("grade", e.target.value)}>
                      <option value="">All</option>
                      {courseFilterOptions.grades.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-6 col-md-3 col-lg-2">
                    <label className="mb-1 d-block" style={labelStyle}>Class Type</label>
                    <select className="form-select form-select-sm" style={inputStyle} value={filters.classType} onChange={(e) => updateFilter("classType", e.target.value)}>
                      <option value="">All</option>
                      {courseFilterOptions.classTypes.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-6 col-md-3 col-lg-2">
                    <label className="mb-1 d-block" style={labelStyle}>Month</label>
                    <input type="month" className="form-control form-control-sm" style={inputStyle} value={filters.month} onChange={(e) => updateFilter("month", e.target.value)} />
                  </div>
                  <div className="col-6 col-md-3 col-lg-2">
                    <label className="mb-1 d-block" style={labelStyle}>Date</label>
                    <input type="date" className="form-control form-control-sm" style={inputStyle} value={filters.date} onChange={(e) => updateFilter("date", e.target.value)} />
                  </div>
                  <div className="col-12 col-md-4">
                    <label className="mb-1 d-block" style={labelStyle}>Scheduled Class</label>
                    <select
                      className="form-select form-select-sm"
                      style={inputStyle}
                      value={filters.sessionId}
                      onChange={(e) => updateFilter("sessionId", e.target.value)}
                      disabled={!filters.date}
                    >
                      <option value="">
                        {loadingScheduledClasses
                          ? "Loading classes..."
                          : filters.date
                          ? "All classes on this date"
                          : "Select a date first"}
                      </option>
                      {scheduledClasses.map((c) => (
                        <option key={c.sessionId} value={c.sessionId}>
                          {c.teacherName} | {c.subject} | {c.grade} | {c.classType || "—"} | {formatTime12h(c.meetingStartTime)} - {formatTime12h(c.meetingEndTime)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>

          {loading ? (
            <>
              <div className="row g-3 mb-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div className="col-6 col-md-3" key={i}>
                    <SkeletonBlock height={82} />
                  </div>
                ))}
              </div>
              <div className="row g-3 mb-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div className="col-lg-4" key={i}>
                    <SkeletonBlock height={320} radius={20} />
                  </div>
                ))}
              </div>
              <div className="row g-3">
                <div className="col-lg-8"><SkeletonBlock height={420} radius={20} /></div>
                <div className="col-lg-4"><SkeletonBlock height={420} radius={20} /></div>
              </div>
            </>
          ) : error ? (
            <div
              className="d-flex align-items-center gap-2"
              role="alert"
              style={{
                background: "rgba(220,53,69,0.08)",
                border: "1px solid rgba(220,53,69,0.25)",
                color: COLORS.danger,
                borderRadius: 14,
                padding: "14px 16px",
                fontSize: 14,
              }}
            >
              <ExclamationTriangleFill size={16} />
              <span>{error}</span>
            </div>
          ) : (
            <>
              {/* ===== KPI strip + status breakdown (modernized) ===== */}
              <div className="row g-3 mb-4 og-att-fadein">
                {/* Total Classes */}
                <div className="col-6 col-lg-3">
                  <div className="og-att-summary-card h-100 d-flex align-items-center gap-3" style={{ ...cardStyle, padding: "18px 20px" }}>
                    <div className="d-grid flex-shrink-0" style={{ width: 50, height: 50, borderRadius: 14, background: "linear-gradient(135deg,#001845,#0a2a63)", color: "#fff", placeItems: "center" }}>
                      <CollectionPlayFill size={21} />
                    </div>
                    <div>
                      <div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1, color: COLORS.ink, letterSpacing: "-.02em" }}>{summary.totalClasses}</div>
                      <div style={{ fontSize: 12, color: COLORS.slate, marginTop: 5, fontWeight: 600 }}>Total Classes</div>
                    </div>
                  </div>
                </div>

                {/* Total Records */}
                <div className="col-6 col-lg-3">
                  <div className="og-att-summary-card h-100 d-flex align-items-center gap-3" style={{ ...cardStyle, padding: "18px 20px" }}>
                    <div className="d-grid flex-shrink-0" style={{ width: 50, height: 50, borderRadius: 14, background: "linear-gradient(135deg,#001845,#0a2a63)", color: "#fff", placeItems: "center" }}>
                      <ClipboardDataFill size={21} />
                    </div>
                    <div>
                      <div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1, color: COLORS.ink, letterSpacing: "-.02em" }}>{summary.totalRecords}</div>
                      <div style={{ fontSize: 12, color: COLORS.slate, marginTop: 5, fontWeight: 600 }}>Attendance Records</div>
                    </div>
                  </div>
                </div>

                {/* Average Attendance (ring) */}
                <div className="col-6 col-lg-3">
                  <div className="og-att-summary-card h-100 d-flex align-items-center gap-3" style={{ ...cardStyle, padding: "18px 20px" }}>
                    <div style={{ position: "relative", width: 50, height: 50, flexShrink: 0 }}>
                      <svg width="50" height="50" viewBox="0 0 50 50" style={{ transform: "rotate(-90deg)" }}>
                        <circle cx="25" cy="25" r={ringR} fill="none" stroke="#eef1f5" strokeWidth="6" />
                        <circle cx="25" cy="25" r={ringR} fill="none" stroke={COLORS.primary} strokeWidth="6" strokeLinecap="round" strokeDasharray={ringC} strokeDashoffset={ringC - (ringC * avgPct) / 100} />
                      </svg>
                      <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: 12, fontWeight: 800, color: COLORS.primary }}>{avgPct}%</span>
                    </div>
                    <div>
                      <div style={{ fontSize: 26, fontWeight: 800, lineHeight: 1, color: COLORS.ink, letterSpacing: "-.02em" }}>{avgPct}%</div>
                      <div style={{ fontSize: 12, color: COLORS.slate, marginTop: 5, fontWeight: 600 }}>Average Attendance</div>
                    </div>
                  </div>
                </div>

                {/* Status Breakdown */}
                <div className="col-12 col-lg-3">
                  <div className="og-att-summary-card h-100" style={{ ...cardStyle, padding: "16px 20px" }}>
                    <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.05em", textTransform: "uppercase", color: COLORS.slateLight, marginBottom: 12 }}>Status Breakdown</div>
                    <div className="row g-2 mb-2">
                      {breakdownSegments.map((s) => (
                        <div className="col-6 d-flex align-items-center gap-2" key={s.label}>
                          <span style={{ width: 10, height: 10, borderRadius: 3, background: s.color, flexShrink: 0 }} />
                          <div>
                            <div style={{ fontSize: 16, fontWeight: 800, lineHeight: 1, color: COLORS.ink }}>{s.value}</div>
                            <div style={{ fontSize: 11, color: COLORS.slate, fontWeight: 600 }}>{s.label}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div style={{ height: 10, borderRadius: 999, overflow: "hidden", display: "flex", background: COLORS.line }}>
                      {breakdownSegments.map((s) => (
                        <span key={s.label} style={{ height: "100%", width: `${pctOfTotal(s.value)}%`, background: s.color }} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Charts */}
              <div className="row g-3 mb-4 og-att-fadein">
                <div className="col-lg-4">
                  <div style={{ ...cardStyle, height: "100%" }}>
                    <div style={{ padding: "20px 22px" }}>
                      <h6 className="mb-3" style={cardTitleStyle}>Attendance Status Distribution</h6>
                      {summary.totalRecords === 0 ? (
                        <p className="text-center py-5 mb-0" style={{ color: COLORS.slate }}>No data for this range.</p>
                      ) : (
                        <div style={{ height: 260 }}>
                          <Doughnut data={statusChartData} options={doughnutOptions} />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div className="col-lg-4">
                  <div style={{ ...cardStyle, height: "100%" }}>
                    <div style={{ padding: "20px 22px" }}>
                      <h6 className="mb-3" style={cardTitleStyle}>Monthly Attendance Trend</h6>
                      {monthlyTrend.length === 0 ? (
                        <p className="text-center py-5 mb-0" style={{ color: COLORS.slate }}>No data for this range.</p>
                      ) : (
                        <div style={{ height: 260 }}>
                          <Line data={monthlyChartData} options={lineBarOptions} />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                <div className="col-lg-4">
                  <div style={{ ...cardStyle, height: "100%" }}>
                    <div style={{ padding: "20px 22px" }}>
                      <h6 className="mb-3" style={cardTitleStyle}>Attendance by Grade</h6>
                      {gradeAttendance.length === 0 ? (
                        <p className="text-center py-5 mb-0" style={{ color: COLORS.slate }}>No data for this range.</p>
                      ) : (
                        <div style={{ height: 260 }}>
                          <Bar data={gradeChartData} options={lineBarOptions} />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="row g-3 mb-4 og-att-fadein">
                {/* Attendance table */}
                <div className="col-lg-8">
                  <div style={{ ...cardStyle, height: "100%" }}>
                    <div style={{ padding: "20px 22px" }}>
                      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                        <h6 className="mb-0" style={cardTitleStyle}>Attendance Records</h6>
                        <div className="d-flex gap-2 flex-wrap">
                          <div className="d-flex align-items-center" style={{ maxWidth: 240, border: `1px solid ${COLORS.line}`, borderRadius: 10, padding: "6px 10px", gap: 6 }}>
                            <Search size={13} color={COLORS.slateLight} />
                            <input
                              type="text"
                              placeholder="Search student, teacher, subject..."
                              value={search}
                              onChange={(e) => setSearch(e.target.value)}
                              style={{ border: "none", outline: "none", fontSize: 12.5, width: "100%" }}
                            />
                          </div>
                          <button
                            type="button"
                            className="og-att-export-pdf d-inline-flex align-items-center gap-2"
                            disabled={records.length === 0}
                            onClick={handleExportPDF}
                            style={{ borderRadius: 999, padding: "7px 14px", fontSize: 12.5, fontWeight: 700, cursor: records.length === 0 ? "not-allowed" : "pointer", opacity: records.length === 0 ? 0.5 : 1 }}
                          >
                            <FileEarmarkPdfFill size={13} /> Export PDF
                          </button>
                          <button
                            type="button"
                            className="og-att-export-xls d-inline-flex align-items-center gap-2"
                            disabled={records.length === 0}
                            onClick={handleExportExcel}
                            style={{ borderRadius: 999, padding: "7px 14px", fontSize: 12.5, fontWeight: 700, cursor: records.length === 0 ? "not-allowed" : "pointer", opacity: records.length === 0 ? 0.5 : 1 }}
                          >
                            <FileEarmarkSpreadsheetFill size={13} /> Export Excel
                          </button>
                        </div>
                      </div>

                      {records.length === 0 ? (
                        <p className="text-center py-5 mb-0" style={{ color: COLORS.slate }}>No attendance records match the current filters.</p>
                      ) : visibleRecords.length === 0 ? (
                        <p className="text-center py-4 mb-0" style={{ color: COLORS.slate }}>No records match "{search}".</p>
                      ) : (
                        <div className="table-responsive" style={{ maxHeight: 520 }}>
                          <table className="table align-middle mb-0">
                            <thead>
                              <tr>
                                {["Student", "Teacher", "Subject", "Grade", "Class Type", "Join Time", "Leave Time", "Duration", "Status", "Reconnects", ""].map((h) => (
                                  <th key={h} style={{ ...labelStyle, borderBottom: `1px solid ${COLORS.line}`, paddingBottom: 10, background: "#fff", position: "sticky", top: 0, zIndex: 2 }}>{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {visibleRecords.map((r) => (
                                <tr key={`${r.sessionId}_${r.studentId}`} className="og-att-row" style={{ borderBottom: `1px solid ${COLORS.line}` }}>
                                  <td style={{ padding: "10px 8px" }}>
                                    <div className="d-flex align-items-center gap-2">
                                      <Avatar name={r.studentName} size={28} />
                                      <span style={{ fontWeight: 700, color: COLORS.ink, fontSize: 13 }}>{r.studentName}</span>
                                    </div>
                                  </td>
                                  <td style={{ color: COLORS.slate, fontSize: 13 }}>{r.teacherName}</td>
                                  <td style={{ color: COLORS.slate, fontSize: 13 }}>{r.subject}</td>
                                  <td style={{ color: COLORS.slate, fontSize: 13 }}>{r.grade}</td>
                                  <td style={{ color: COLORS.slate, fontSize: 13 }}>{r.classType || "—"}</td>
                                  <td className="text-nowrap" style={{ color: COLORS.slate, fontSize: 12.5 }}>{formatDateTime(r.joinTime)}</td>
                                  <td className="text-nowrap" style={{ color: COLORS.slate, fontSize: 12.5 }}>{formatDateTime(r.leaveTime)}</td>
                                  <td style={{ color: COLORS.slate, fontSize: 13 }}>{r.durationMinutes != null ? `${r.durationMinutes} min` : "—"}</td>
                                  <td><StatusBadge status={r.status} /></td>
                                  <td>
                                    {r.reconnectCount > 0 ? (
                                      <span
                                        className="d-inline-flex align-items-center gap-1"
                                        style={{ background: "rgba(0,24,69,0.08)", color: COLORS.navy, borderRadius: 999, padding: "4px 9px", fontSize: 11, fontWeight: 700 }}
                                      >
                                        <ArrowRepeat size={10} />{r.reconnectCount}
                                      </span>
                                    ) : (
                                      <span style={{ color: COLORS.slateLight }}>—</span>
                                    )}
                                  </td>
                                  <td>
                                    <button
                                      type="button"
                                      className="og-att-viewbtn"
                                      title="View Details"
                                      onClick={() => openRecordDetails(r)}
                                      style={{
                                        width: 30,
                                        height: 30,
                                        borderRadius: 9,
                                        border: `1px solid ${COLORS.line}`,
                                        background: "#fff",
                                        color: COLORS.slate,
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        cursor: "pointer",
                                      }}
                                    >
                                      <EyeFill size={13} />
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Low attendance */}
                <div className="col-lg-4">
                  <div style={{ ...cardStyle, height: "100%" }}>
                    <div style={{ padding: "20px 22px" }}>
                      <div className="d-flex align-items-center gap-2 mb-3">
                        <ExclamationTriangleFill size={15} color={COLORS.danger} />
                        <h6 className="mb-0" style={cardTitleStyle}>Low Attendance</h6>
                        <span style={{ color: COLORS.slateLight, fontSize: 12 }}>(below {AT_RISK_THRESHOLD}%)</span>
                      </div>
                      {lowAttendance.length === 0 ? (
                        <p className="text-center py-4 mb-0" style={{ color: COLORS.slate }}>No students below {AT_RISK_THRESHOLD}% attendance.</p>
                      ) : (
                        <div style={{ maxHeight: 480, overflowY: "auto" }}>
                          {lowAttendance.map((s, i) => {
                            const barColor = s.attendancePct < 50 ? COLORS.danger : COLORS.primary;
                            return (
                              <div
                                key={`${s.studentId}_${s.subject}_${s.grade}_${i}`}
                                role="button"
                                className="og-risk-card"
                                onClick={() => openStudentHistory(s)}
                                title="View attendance history"
                                style={{ borderRadius: 14, padding: "10px 8px", marginBottom: 2 }}
                              >
                                <div className="d-flex align-items-center gap-2">
                                  <Avatar name={s.studentName} size={32} />
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div className="d-flex justify-content-between align-items-baseline">
                                      <span style={{ fontWeight: 700, color: COLORS.ink, fontSize: 13, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                        {s.studentName}
                                      </span>
                                      <span style={{ fontWeight: 700, color: barColor, fontSize: 12.5, flexShrink: 0, marginLeft: 8 }}>
                                        {s.attendancePct}%
                                      </span>
                                    </div>
                                    <div style={{ color: COLORS.slateLight, fontSize: 11.5, marginBottom: 6 }}>
                                      {s.subject} · {s.teacherName}
                                    </div>
                                    <div style={{ height: 5, borderRadius: 999, background: COLORS.line, overflow: "hidden" }}>
                                      <div style={{ height: "100%", width: `${s.attendancePct}%`, background: barColor, borderRadius: 999 }} />
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* View Details / Student History modal */}
      {modalData && (
        <div className="modal d-block" tabIndex="-1" style={{ background: "rgba(0,13,41,0.55)" }}>
          <div className="modal-dialog modal-lg modal-dialog-scrollable">
            <div className="modal-content" style={{ borderRadius: 18, border: "none", overflow: "hidden" }}>
              <div
                className="modal-header"
                style={{ background: `linear-gradient(135deg, ${COLORS.navy}, ${COLORS.navyDeep})`, border: "none", padding: "18px 22px" }}
              >
                <h5 className="modal-title" style={{ fontWeight: 600, color: "#fff", fontSize: 18 }}>
                  {modalData.mode === "record" ? "Attendance Details" : `Attendance History — ${modalData.studentName}`}
                </h5>
                <button
                  type="button"
                  className="og-att-modal-close"
                  onClick={() => setModalData(null)}
                  aria-label="Close"
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: "50%",
                    border: "none",
                    background: "rgba(255,255,255,0.1)",
                    color: "#fff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                >
                  <XLg size={13} />
                </button>
              </div>
              <div className="modal-body" style={{ padding: "22px" }}>
                {modalData.mode === "record" ? (
                  <>
                    {modalData.refreshing && (
                      <div
                        className="d-flex align-items-center gap-2 mb-3"
                        style={{ color: COLORS.slateLight, fontSize: 12 }}
                      >
                        <span className="spinner-border spinner-border-sm" style={{ width: 12, height: 12 }} />
                        Refreshing live attendance data…
                      </div>
                    )}
                    <RecordDetails record={modalData.record} />
                  </>
                ) : (
                  <StudentHistory rows={modalData.rows} />
                )}
              </div>
              <div className="modal-footer" style={{ border: "none", padding: "0 22px 20px" }}>
                <button
                  type="button"
                  onClick={() => setModalData(null)}
                  style={{
                    background: COLORS.bg,
                    border: `1px solid ${COLORS.line}`,
                    color: COLORS.ink,
                    borderRadius: 999,
                    padding: "9px 20px",
                    fontWeight: 700,
                    fontSize: 13.5,
                    cursor: "pointer",
                  }}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ================= MODAL SUB-COMPONENTS =================

function InfoBlock({ title, children }) {
  return (
    <div className="mb-3">
      <h6 className="mb-2" style={{ fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: COLORS.slateLight }}>
        {title}
      </h6>
      <div className="row g-2">{children}</div>
    </div>
  );
}

function InfoItem({ label, value }) {
  return (
    <div className="col-6">
      <div style={{ fontSize: 12, color: COLORS.slateLight }}>{label}</div>
      <div style={{ fontWeight: 700, color: COLORS.ink, fontSize: 13.5 }}>{value || "—"}</div>
    </div>
  );
}

// A leave time of null means the student hasn't left yet (session still
// running) — shown as a live pill instead of a bare dash.
function LeaveTimeValue({ leaveTime }) {
  if (leaveTime) return <>{formatTimeOnly(leaveTime)}</>;
  return (
    <span
      className="d-inline-flex align-items-center gap-1"
      style={{ background: "rgba(255,146,4,0.16)", color: COLORS.primaryDeep, borderRadius: 999, padding: "3px 9px", fontSize: 11.5, fontWeight: 700 }}
    >
      <span className="og-att-live-dot" style={{ width: 6, height: 6, borderRadius: "50%", background: COLORS.primaryDeep, display: "inline-block" }} />
      Currently in class
    </span>
  );
}

function DurationValue({ durationMinutes, leaveTime }) {
  if (durationMinutes != null) return <>{durationMinutes} minutes</>;
  if (!leaveTime) return <span style={{ color: COLORS.slateLight, fontStyle: "italic" }}>Still running</span>;
  return <>—</>;
}

function RecordDetails({ record: r }) {
  // Every real join/leave cycle lives in attendanceHistory (seeded on
  // first join); fall back to the flat joinTime/leaveTime/durationMinutes
  // fields only for a legacy row that predates that array.
  const sessions =
    r.status === "Absent"
      ? []
      : r.attendanceHistory && r.attendanceHistory.length > 0
      ? r.attendanceHistory
      : [{ joinTime: r.joinTime, leaveTime: r.leaveTime, durationMinutes: r.durationMinutes }];

  const finalLeaveTime = sessions.length > 0 ? sessions[sessions.length - 1].leaveTime : r.leaveTime;

  return (
    <>
      <div className="d-flex align-items-center gap-3 mb-3">
        <Avatar name={r.studentName} size={44} />
        <div>
          <div style={{ fontWeight: 700, color: COLORS.ink, fontSize: 15.5 }}>{r.studentName}</div>
          <div style={{ color: COLORS.slateLight, fontSize: 12.5 }}>{r.studentEmail || "—"}</div>
        </div>
      </div>

      <InfoBlock title="Teacher Information">
        <InfoItem label="Name" value={r.teacherName} />
        <InfoItem label="Email" value={r.teacherEmail} />
      </InfoBlock>

      <InfoBlock title="Course Information">
        <InfoItem label="Subject" value={r.subject} />
        <InfoItem label="Grade" value={r.grade} />
        <InfoItem label="Class Type" value={r.classType || "—"} />
        <InfoItem label="Class Date" value={formatDateOnly(r.sessionDate)} />
      </InfoBlock>

      <div className="mb-3">
        <h6 className="mb-2" style={{ fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: COLORS.slateLight }}>
          Attendance History
        </h6>
        {r.status === "Absent" ? (
          <p className="mb-0" style={{ color: COLORS.slate }}>This student did not join this class — marked Absent.</p>
        ) : (
          sessions.map((s, i) => (
            <div
              key={i}
              className={i > 0 ? "mt-3 pt-3" : ""}
              style={i > 0 ? { borderTop: `1px solid ${COLORS.line}` } : undefined}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontWeight: 700,
                  fontSize: 13.5,
                  color: COLORS.navy,
                  marginBottom: 10,
                  }}
              >
                <span style={{ width: 7, height: 7, borderRadius: "50%", background: COLORS.primary, flexShrink: 0 }} />
                Session {i + 1}
                {i > 0 ? " (Rejoined)" : ""}
              </div>
              <div className="row g-2">
                <InfoItem label="Join Time" value={formatTimeOnly(s.joinTime)} />
                <InfoItem label="Leave Time" value={<LeaveTimeValue leaveTime={s.leaveTime} />} />
                <InfoItem label="Duration" value={<DurationValue durationMinutes={s.durationMinutes} leaveTime={s.leaveTime} />} />
              </div>
            </div>
          ))
        )}
      </div>

      {r.status !== "Absent" && (
        <div>
          <h6 className="mb-2" style={{ fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: COLORS.slateLight }}>
            Summary
          </h6>
          <div className="row g-2">
            <InfoItem label="First Join" value={formatTimeOnly(r.joinTime)} />
            <InfoItem label="Final Leave" value={<LeaveTimeValue leaveTime={finalLeaveTime} />} />
            <InfoItem label="Total Duration" value={<DurationValue durationMinutes={r.durationMinutes} leaveTime={finalLeaveTime} />} />
            <InfoItem label="Reconnects" value={String(r.reconnectCount || 0)} />
            <InfoItem label="Final Status" value={<StatusBadge status={r.status} />} />
          </div>
        </div>
      )}
    </>
  );
}

function StudentHistory({ rows }) {
  if (!rows || rows.length === 0) {
    return <p className="mb-0" style={{ color: COLORS.slate }}>No attendance records found for this student in the current filters.</p>;
  }
  return (
    <div className="table-responsive">
      <table className="table table-sm align-middle mb-0">
        <thead>
          <tr>
            {["Class Date", "Join Time", "Leave Time", "Duration", "Status", "Reconnects"].map((h) => (
              <th key={h} style={{ ...labelStyle, borderBottom: `1px solid ${COLORS.line}` }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...rows]
            .sort((a, b) => new Date(b.sessionDate) - new Date(a.sessionDate))
            .map((r) => (
              <tr key={`${r.sessionId}_${r.studentId}`} style={{ borderBottom: `1px solid ${COLORS.line}` }}>
                <td style={{ fontSize: 13, color: COLORS.ink, fontWeight: 700 }}>{formatDateOnly(r.sessionDate)}</td>
                <td style={{ fontSize: 13, color: COLORS.slate }}>{formatDateTime(r.joinTime)}</td>
                <td style={{ fontSize: 13, color: COLORS.slate }}>{formatDateTime(r.leaveTime)}</td>
                <td style={{ fontSize: 13, color: COLORS.slate }}>{r.durationMinutes != null ? `${r.durationMinutes} min` : "—"}</td>
                <td><StatusBadge status={r.status} /></td>
                <td style={{ fontSize: 13, color: COLORS.slate }}>{r.reconnectCount || 0}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}

export default AdminAttendanceManagement;