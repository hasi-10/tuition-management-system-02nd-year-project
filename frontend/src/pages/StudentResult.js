import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import StudentSidebar from "../components/StudentSlidebar";
import StudentTopBar from "../components/StudentTopBar";
import API from "../services/api";
import {
  TrophyFill,
  GraphUp,
  JournalText,
  BookFill,
  TrashFill,
  CheckCircleFill,
  ExclamationTriangleFill,
  XCircleFill,
  PatchQuestionFill,
  ClipboardDataFill,
  FileEarmarkPdfFill,
  FileEarmarkSpreadsheetFill,
  CalendarMonth,
  ChevronDown,
  ChevronRight,
} from "react-bootstrap-icons";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single headline stat (Average score). Navy is
// the real second accent — section icons, chart line. Score bands
// (green/amber/red) are the only place semantic color is used, since a
// score genuinely needs a pass/borderline/fail signal.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

// Student Results & Monthly Performance — combines the two real result
// sources into one view (GET /api/results/student/:id,
// backend/controllers/ResultsController.js): the already-completed
// Online Quiz module (Submission/Quiz, untouched) and the new Manual
// Assessment module. Nothing here re-scores a quiz or re-implements any
// quiz logic — it only displays what that merge endpoint already computed.

function StudentResult() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);
  const [student, setStudent] = useState({ fullName: "", profileImage: "" });
  const [loading, setLoading] = useState(true);
  // null = still loading; a string = the exact 403 message from
  // requireActivePayment, shown as a "Payment Expired" state instead of
  // partial/broken results.
  const [accessError, setAccessError] = useState(null);
  const [bySubject, setBySubject] = useState({});
  const [monthly, setMonthly] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [yearlySubject, setYearlySubject] = useState("");
  const [yearlyYear, setYearlyYear] = useState(new Date().getFullYear());
  const [yearlyData, setYearlyData] = useState([]);
  const [yearlyLoading, setYearlyLoading] = useState(false);

  // Monthly Summary accordion — which Year+Month+Subject rows are expanded.
  // Purely a display toggle; no extra fetch, reuses the `monthly` data
  // (with its per-bucket `items`) already returned by loadResults().
  const [expandedMonths, setExpandedMonths] = useState(new Set());
  const toggleMonth = (key) => {
    setExpandedMonths((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadProfile();
    loadResults();
  }, []);

  useEffect(() => {
    if (yearlySubject) loadYearlyPerformance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yearlySubject, yearlyYear]);

  const loadProfile = async () => {
    try {
      const email = localStorage.getItem("email");
      const res = await API.get(`/auth/profile/${email}`);
      setStudent(res.data.data);
    } catch (err) {
      console.log(err);
    }
  };

  const loadResults = async () => {
    setLoading(true);
    setAccessError(null);
    try {
      const studentId = localStorage.getItem("userId");
      // Opts out of the global payment-expired redirect (see services/api.js)
      // — a 403 here is shown as an inline "Payment Expired" state on this
      // page instead of a hard redirect away from it.
      const res = await API.get(`/results/student/${studentId}`, { skipPaymentRedirect: true });
      const data = res.data?.data;
      setBySubject(data?.bySubject || {});
      setMonthly(data?.monthly || []);
      setSubjects(data?.subjects || []);
      if (data?.subjects?.length) setYearlySubject((prev) => prev || data.subjects[0]);
    } catch (err) {
      console.log(err);
      if (err.response?.status === 403) {
        setAccessError(err.response.data?.message || "Payment Expired");
      }
    } finally {
      setLoading(false);
    }
  };

  const loadYearlyPerformance = async () => {
    setYearlyLoading(true);
    try {
      const studentId = localStorage.getItem("userId");
      const res = await API.get(`/results/student/${studentId}/yearly`, {
        params: { subject: yearlySubject, year: yearlyYear },
        skipPaymentRedirect: true,
      });
      setYearlyData(res.data?.data?.monthly || []);
    } catch (err) {
      console.log(err);
      setYearlyData([]);
    } finally {
      setYearlyLoading(false);
    }
  };

  // Only quiz results can be deleted here — manual assessment marks are
  // Teacher/Admin-owned, students have read-only access to those (per
  // spec), so no delete action is offered for them.
  const handleDeleteQuiz = async (submissionId) => {
    if (!window.confirm("Delete this quiz result? This cannot be undone.")) return;
    try {
      await axios.delete(`http://localhost:5000/api/submissions/${submissionId}`);
      loadResults();
    } catch (err) {
      console.log(err);
      alert("Failed to delete result.");
    }
  };

  // ---- theme tokens (derived only from navy / orange / white / bg) ----
  const t = {
    page: darkMode ? COLORS.navy : COLORS.bg,
    surface: darkMode ? "rgba(255,255,255,0.06)" : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.04)" : COLORS.bg,
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.10)",
    text: darkMode ? COLORS.white : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "rgba(0,24,69,0.35)",
  };

  // Same formula StudentResult.js always used for a quiz's percent, plus
  // the manual-assessment case (obtained/total) — the ratio math itself
  // isn't quiz-specific, it's just "score out of total".
  const getPercent = (item) => {
    if (item.total && item.total > 0) {
      return Math.round((item.obtained / item.total) * 100);
    }
    if (item.answers && item.answers.length > 0) {
      const correct = item.answers.filter((a) => a.selectedAnswer === a.correctAnswer).length;
      return Math.round((correct / item.answers.length) * 100);
    }
    return null;
  };

  const scoreTone = (percent) => {
    if (percent === null) return { color: t.textFaint, icon: null };
    if (percent >= 75) return { color: "#10b981", icon: CheckCircleFill };
    if (percent >= 50) return { color: "#f59e0b", icon: ExclamationTriangleFill };
    return { color: "#ef4444", icon: XCircleFill };
  };

  const allItems = useMemo(() => Object.values(bySubject).flat(), [bySubject]);

  // Detailed Assessment Table — every individual manual-assessment mark a
  // teacher/admin has entered (quiz attempts are excluded: this table is
  // specifically the Assessment-collection detail view, not a duplicate of
  // the Results-by-subject list above). Recomputed from `allItems` on every
  // render, so it updates automatically the moment `loadResults()` refetches
  // — i.e. whenever the student reloads the page after a new mark is added.
  const detailedAssessments = useMemo(
    () =>
      allItems
        .filter((i) => i.source === "assessment")
        .slice()
        .sort((a, b) => new Date(b.date) - new Date(a.date)),
    [allItems]
  );

  // ---- summary stats (across both quiz + manual assessment results) ----
  const stats = useMemo(() => {
    const total = allItems.length;
    const percents = allItems.map(getPercent).filter((p) => p !== null);
    const average = percents.length ? Math.round(percents.reduce((a, b) => a + b, 0) / percents.length) : 0;
    const best = percents.length ? Math.max(...percents) : 0;
    return { total, average, best, subjects: subjects.length };
  }, [allItems, subjects]);

  const statCards = [
    { label: "Total results", value: stats.total, icon: JournalText, color: "#4f46e5" },
    { label: "Average score", value: `${stats.average}%`, icon: GraphUp, highlight: true },
    { label: "Best score", value: `${stats.best}%`, icon: TrophyFill, color: "#10b981" },
    { label: "Subjects", value: stats.subjects, icon: BookFill, color: "#0ea5e9" },
  ];

  // ---- Report Download (Personal Performance Report) ----
  const reportRows = () =>
    allItems
      .slice()
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .map((i) => [
        i.subject || "-",
        i.title,
        i.assessmentType,
        i.total ? `${i.obtained}/${i.total}` : `${i.obtained}`,
        getPercent(i) !== null ? `${getPercent(i)}%` : "-",
        i.date ? new Date(i.date).toLocaleDateString() : "-",
      ]);

  const downloadPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text(`Personal Performance Report — ${student.fullName || "Student"}`, 14, 16);
    doc.setFontSize(10);
    doc.text(`Average: ${stats.average}%  ·  Best: ${stats.best}%  ·  Total results: ${stats.total}`, 14, 23);
    autoTable(doc, {
      startY: 28,
      head: [["Subject", "Title", "Type", "Marks", "Score", "Date"]],
      body: reportRows(),
      styles: { fontSize: 8.5 },
      headStyles: { fillColor: [0, 24, 69] },
    });
    doc.save(`performance-report-${student.fullName || "student"}.pdf`);
  };

  const downloadExcel = () => {
    const rows = [["Subject", "Title", "Type", "Marks", "Score", "Date"], ...reportRows()];
    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Performance Report");
    XLSX.writeFile(workbook, `performance-report-${student.fullName || "student"}.xlsx`);
  };

  const initialsOf = (name) =>
    (name || "")
      .split(" ")
      .map((w) => w[0])
      .join("")
      .substring(0, 2)
      .toUpperCase() || "S";

  // one "Title .......... 18/20" row, shared by the by-subject list and
  // the Monthly Performance list
  // Quiz results are clickable — opens the full question-by-question
  // review for that exact attempt (GET /api/submissions/:id/review).
  // Manual assessment rows stay non-interactive here, per spec: this
  // review feature is quiz-only, kept separate from the Assessment
  // module. Quiz-taking itself is never re-entered from this row — it's
  // a review-only destination (see QuizResultDetails.js).
  const ResultRow = ({ item, showDelete }) => {
    const percent = getPercent(item);
    const tone = scoreTone(percent);
    const Icon = item.source === "quiz" ? PatchQuestionFill : ClipboardDataFill;
    const clickable = item.source === "quiz";
    return (
      <div
        className="d-flex align-items-center gap-2 py-2"
        style={clickable ? { cursor: "pointer" } : undefined}
        onClick={clickable ? () => navigate(`/quiz-result/${item.id}`) : undefined}
        title={clickable ? "View detailed result" : undefined}
      >
        <Icon size={13} color={item.source === "quiz" ? "#0ea5e9" : "#8b5cf6"} className="flex-shrink-0" />
        <span style={{ fontSize: 13.5, color: t.text, fontWeight: 600, whiteSpace: "nowrap" }}>{item.title}</span>
        <span style={{ flex: 1, borderBottom: `1px dotted ${t.textFaint}`, marginBottom: 4 }} />
        <span className="d-flex align-items-center gap-1 fw-bold flex-shrink-0" style={{ fontSize: 13.5, color: tone.color }}>
          {tone.icon && <tone.icon size={11} />}
          {item.total ? `${item.obtained}/${item.total}` : item.obtained}
          {percent !== null && <small style={{ color: t.textMuted, fontWeight: 500 }}>&nbsp;({percent}%)</small>}
        </span>
        {clickable && <ChevronRight size={13} color={t.textFaint} className="flex-shrink-0" />}
        {showDelete && item.source === "quiz" && (
          <button
            title="Delete result"
            className="btn btn-sm border-0 flex-shrink-0"
            style={{ background: "#ef44441f", color: "#ef4444", borderRadius: 8, padding: "3px 7px" }}
            onClick={(e) => { e.stopPropagation(); handleDeleteQuiz(item.id); }}
          >
            <TrashFill size={11} />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <StudentSidebar />

      <div className="flex-grow-1" style={{ background: t.page, minHeight: "100vh", overflowY: "auto", height: "100vh" }}>
        <div className="px-5">
          <StudentTopBar darkMode={darkMode} student={student} title="My Results" subtitle="Quiz results and manual assessments, combined" />
        </div>

        <div className="container-fluid px-5 pt-4 pb-5">
          {loading ? (
            <div className="text-center py-5" style={{ color: t.textMuted }}>Loading results...</div>
          ) : accessError ? (
            <div className="rounded-4 p-4 text-center" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <div className="rounded-circle d-inline-flex align-items-center justify-content-center mb-3" style={{ width: 64, height: 64, background: "rgba(239,68,68,0.12)" }}>
                <ExclamationTriangleFill size={28} color="#ef4444" />
              </div>
              <h5 className="fw-bold mb-2" style={{ color: t.text }}>Payment Expired</h5>
              <p className="mb-3" style={{ color: t.textMuted, fontSize: 13.5, maxWidth: 460, margin: "0 auto" }}>{accessError}</p>
              <button className="btn rounded-pill fw-bold border-0" style={{ background: COLORS.primary, color: COLORS.white, fontSize: 13.5, padding: "10px 26px" }} onClick={() => navigate("/payment")}>
                Renew Payment
              </button>
            </div>
          ) : (
            <>
              {/* ================= STAT CARDS + DOWNLOAD ================= */}
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                <h6 className="fw-bold mb-0" style={{ color: t.text }}>
                  {initialsOf(student.fullName)} &middot; {student.fullName || "My performance"}
                </h6>
                <div className="d-flex gap-2">
                  <button
                    className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                    style={{ background: "#ef44441f", color: "#ef4444", fontSize: 12, padding: "8px 16px" }}
                    onClick={downloadPdf}
                    disabled={allItems.length === 0}
                  >
                    <FileEarmarkPdfFill size={13} /> PDF
                  </button>
                  <button
                    className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                    style={{ background: "#10b9811f", color: "#10b981", fontSize: 12, padding: "8px 16px" }}
                    onClick={downloadExcel}
                    disabled={allItems.length === 0}
                  >
                    <FileEarmarkSpreadsheetFill size={13} /> Excel
                  </button>
                </div>
              </div>

              <div className="row g-4 mb-4">
                {statCards.map((card, i) => (
                  <div className="col-md-6 col-xl-3" key={i}>
                    <div className="rounded-4 h-100 p-4" style={{ background: card.highlight ? COLORS.primary : t.surface, border: card.highlight ? "none" : `1px solid ${t.border}` }}>
                      <div className="d-flex justify-content-between align-items-start">
                        <div>
                          <div style={{ fontSize: 12, fontWeight: 600, color: card.highlight ? "rgba(255,255,255,0.85)" : t.textMuted }} className="mb-2">{card.label}</div>
                          <h3 className="fw-bold mb-0" style={{ color: card.highlight ? COLORS.white : t.text }}>{card.value}</h3>
                        </div>
                        <div className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: 48, height: 48, background: card.highlight ? "rgba(255,255,255,0.20)" : `${card.color}1f` }}>
                          <card.icon size={20} color={card.highlight ? COLORS.white : card.color} />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* ================= RESULTS, GROUPED BY SUBJECT ================= */}
              {allItems.length === 0 ? (
                <div className="text-center py-5 rounded-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  <JournalText size={40} color={t.textFaint} className="mb-3" />
                  <h6 className="fw-bold mb-1" style={{ color: t.text }}>No results yet</h6>
                  <small style={{ color: t.textMuted }}>Results will appear here once you complete a quiz or a teacher enters an assessment mark.</small>
                </div>
              ) : (
                <div className="row g-3 mb-4">
                  {Object.entries(bySubject).map(([subject, items]) => (
                    <div className="col-md-6" key={subject}>
                      <div className="rounded-4 p-4 h-100" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                        <div className="d-flex align-items-center gap-2 mb-2">
                          <BookFill size={14} color={COLORS.primary} />
                          <h6 className="fw-bold mb-0" style={{ color: t.text }}>{subject}</h6>
                        </div>
                        {items.map((item) => (
                          <ResultRow key={item.id} item={item} showDelete />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* ================= MONTHLY SUMMARY (accordion) ================= */}
              {/* Dynamically aggregated from the stored assessment + quiz
                  records on every load — grouped by Year, Month, Subject —
                  never read from a cached/precomputed total. Expanding a
                  row reuses that same bucket's `items` array (already part
                  of the one /results fetch) — no extra query. */}
              {monthly.length > 0 && (
                <div className="rounded-4 p-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  <div className="d-flex align-items-center gap-2 mb-3">
                    <CalendarMonth size={16} color={COLORS.navy} />
                    <h6 className="fw-bold mb-0" style={{ color: t.text }}>Monthly Summary</h6>
                  </div>

                  <div className="d-flex flex-column gap-2">
                    {monthly.map((bucket) => {
                      const key = `${bucket.year}-${bucket.month}-${bucket.subject}`;
                      const isOpen = expandedMonths.has(key);
                      const tone = scoreTone(bucket.averagePct);
                      const rows = bucket.items
                        .slice()
                        .sort((a, b) => new Date(a.date) - new Date(b.date));
                      return (
                        <div key={key} className="rounded-4" style={{ border: `1px solid ${t.border}`, overflow: "hidden" }}>
                          <button
                            className="btn w-100 border-0 d-flex align-items-center justify-content-between flex-wrap gap-2"
                            style={{ background: isOpen ? t.surfaceSoft : "transparent", padding: "14px 16px", borderRadius: 0 }}
                            onClick={() => toggleMonth(key)}
                          >
                            <span className="d-flex align-items-center gap-2">
                              {isOpen ? <ChevronDown size={13} color={t.textMuted} /> : <ChevronRight size={13} color={t.textMuted} />}
                              <span className="fw-bold" style={{ color: t.text, fontSize: 14 }}>{bucket.month} {bucket.year}</span>
                              <span className="rounded-pill px-2 py-1 fw-bold" style={{ background: `${COLORS.primary}1f`, color: COLORS.primary, fontSize: 11 }}>{bucket.subject}</span>
                            </span>
                            <span className="d-flex align-items-center gap-3" style={{ fontSize: 12 }}>
                              <span style={{ color: t.textMuted }}>Results: <b style={{ color: t.text }}>{bucket.resultsCount}</b></span>
                              <span style={{ color: t.textMuted }}>Obtained: <b style={{ color: t.text }}>{bucket.totalObtained}</b></span>
                              <span style={{ color: t.textMuted }}>Possible: <b style={{ color: t.text }}>{bucket.totalPossible}</b></span>
                              <span className="rounded-pill px-2 py-1 fw-bold" style={{ background: `${tone.color}1f`, color: tone.color }}>Average: {bucket.averagePct}%</span>
                            </span>
                          </button>

                          {isOpen && (
                            <div className="p-3" style={{ borderTop: `1px solid ${t.border}` }}>
                              <div className="table-responsive">
                                <table className="table align-middle mb-0" style={{ fontSize: 12.5 }}>
                                  <thead>
                                    <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                                      {["Assessment Name", "Type", "Date", "Marks", "Total", "Percentage"].map((h) => (
                                        <th key={h} style={{ color: t.textMuted, fontWeight: 700, fontSize: 11, textTransform: "uppercase", border: "none" }}>{h}</th>
                                      ))}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {rows.map((item) => {
                                      const percent = getPercent(item);
                                      return (
                                        <tr key={item.id} style={{ borderBottom: `1px solid ${t.border}` }}>
                                          <td style={{ color: t.text, fontWeight: 600 }}>{item.title}</td>
                                          <td style={{ color: t.textMuted }}>{item.assessmentType}</td>
                                          <td style={{ color: t.textMuted }}>{item.date ? new Date(item.date).toLocaleDateString("en-CA") : "-"}</td>
                                          <td style={{ color: t.textMuted }}>{item.obtained}</td>
                                          <td style={{ color: t.textMuted }}>{item.total}</td>
                                          <td style={{ color: percent !== null ? scoreTone(percent).color : t.textFaint, fontWeight: 700 }}>
                                            {percent !== null ? `${percent}%` : "—"}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>

                              {/* Monthly Total — repeats the header's own numbers,
                                  right below the assessment list, per spec. */}
                              <div className="d-flex align-items-center flex-wrap gap-3 mt-3 pt-3" style={{ borderTop: `1px dashed ${t.border}`, fontSize: 12.5 }}>
                                <span className="fw-bold" style={{ color: t.text }}>Monthly Total</span>
                                <span style={{ color: t.textMuted }}>Results: <b style={{ color: t.text }}>{bucket.resultsCount}</b></span>
                                <span style={{ color: t.textMuted }}>Obtained: <b style={{ color: t.text }}>{bucket.totalObtained}</b></span>
                                <span style={{ color: t.textMuted }}>Possible: <b style={{ color: t.text }}>{bucket.totalPossible}</b></span>
                                <span style={{ color: tone.color, fontWeight: 700 }}>Average: {bucket.averagePct}%</span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ================= DETAILED ASSESSMENT TABLE ================= */}
              {/* Every individual manual-assessment mark, flat (not grouped).
                  Reads straight from the same unified results fetch, so it
                  refreshes automatically whenever a teacher/admin adds a new
                  mark and the student reloads this page. */}
              {detailedAssessments.length > 0 && (
                <div className="rounded-4 p-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  <div className="d-flex align-items-center gap-2 mb-3">
                    <ClipboardDataFill size={16} color={COLORS.navy} />
                    <h6 className="fw-bold mb-0" style={{ color: t.text }}>Detailed Assessment Table</h6>
                  </div>
                  <div className="table-responsive">
                    <table className="table align-middle mb-0" style={{ fontSize: 12.5 }}>
                      <thead>
                        <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                          {["Assessment Name", "Assessment Type", "Exam Date", "Subject", "Marks Obtained", "Total Marks", "Percentage"].map((h) => (
                            <th key={h} style={{ color: t.textMuted, fontWeight: 700, fontSize: 11, textTransform: "uppercase", border: "none" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {detailedAssessments.map((item) => {
                          const percent = getPercent(item);
                          return (
                            <tr key={item.id} style={{ borderBottom: `1px solid ${t.border}` }}>
                              <td style={{ color: t.text, fontWeight: 600 }}>{item.title}</td>
                              <td style={{ color: t.textMuted }}>{item.assessmentType}</td>
                              <td style={{ color: t.textMuted }}>{item.date ? new Date(item.date).toLocaleDateString("en-CA") : "-"}</td>
                              <td style={{ color: t.textMuted }}>{item.subject}</td>
                              <td style={{ color: t.textMuted }}>{item.obtained}</td>
                              <td style={{ color: t.textMuted }}>{item.total}</td>
                              <td style={{ color: percent !== null ? scoreTone(percent).color : t.textFaint, fontWeight: 700 }}>
                                {percent !== null ? `${percent}%` : "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ================= YEARLY PERFORMANCE ================= */}
              {subjects.length > 0 && (
                <div className="rounded-4 p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
                    <div className="d-flex align-items-center gap-2">
                      <GraphUp size={16} color={COLORS.navy} />
                      <h6 className="fw-bold mb-0" style={{ color: t.text }}>Yearly Performance</h6>
                    </div>
                    <div className="d-flex gap-2">
                      <select
                        className="form-select rounded-pill"
                        style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}`, fontSize: 12.5, width: "auto" }}
                        value={yearlySubject}
                        onChange={(e) => setYearlySubject(e.target.value)}
                      >
                        {subjects.map((s) => (<option key={s} value={s}>{s}</option>))}
                      </select>
                      <select
                        className="form-select rounded-pill"
                        style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}`, fontSize: 12.5, width: "auto" }}
                        value={yearlyYear}
                        onChange={(e) => setYearlyYear(Number(e.target.value))}
                      >
                        {[yearlyYear - 1, yearlyYear, yearlyYear + 1].map((y) => (<option key={y} value={y}>{y}</option>))}
                      </select>
                    </div>
                  </div>

                  {yearlyLoading ? (
                    <div className="text-center py-4" style={{ color: t.textMuted, fontSize: 13 }}>Loading…</div>
                  ) : (
                    <>
                      <ResponsiveContainer width="100%" height={260}>
                        <LineChart data={yearlyData.map((m) => ({ month: m.month.slice(0, 3), performance: m.performancePct }))}>
                          <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
                          <XAxis dataKey="month" stroke={t.textMuted} fontSize={12} />
                          <YAxis stroke={t.textMuted} fontSize={12} domain={[0, 100]} />
                          <Tooltip contentStyle={{ background: t.surface, border: `1px solid ${t.border}`, borderRadius: 12, color: t.text }} formatter={(v) => `${v}%`} />
                          <Line type="monotone" dataKey="performance" stroke={COLORS.primary} strokeWidth={3} dot={{ r: 4, fill: COLORS.primary }} />
                        </LineChart>
                      </ResponsiveContainer>

                      {/* Monthly marks table below the graph */}
                      <div className="table-responsive mt-3">
                        <table className="table align-middle mb-0" style={{ fontSize: 12.5 }}>
                          <thead>
                            <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                              {["Month", "Results", "Marks Obtained", "Marks Possible", "Performance"].map((h) => (
                                <th key={h} style={{ color: t.textMuted, fontWeight: 700, fontSize: 11, textTransform: "uppercase", border: "none" }}>{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {yearlyData.map((m) => (
                              <tr key={m.month} style={{ borderBottom: `1px solid ${t.border}` }}>
                                <td style={{ color: t.text, fontWeight: 600 }}>{m.month}</td>
                                <td style={{ color: t.textMuted }}>{m.itemCount}</td>
                                <td style={{ color: t.textMuted }}>{m.totalObtained}</td>
                                <td style={{ color: t.textMuted }}>{m.totalPossible}</td>
                                <td style={{ color: scoreTone(m.performancePct).color, fontWeight: 700 }}>
                                  {m.performancePct}%
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default StudentResult;
