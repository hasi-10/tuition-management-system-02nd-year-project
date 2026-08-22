import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import StudentSidebar from "../components/StudentSlidebar";
import StudentTopBar from "../components/StudentTopBar";
import API from "../services/api";
import {
  TrophyFill,
  GraphUp,
  JournalText,
  CheckCircleFill,
  PatchQuestionFill,
  ExclamationTriangleFill,
  Search,
  Eye,
} from "react-bootstrap-icons";

// Brand palette — matches every other student page (StudentResult.js).
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

// Dedicated Quiz Results page — a flat, filterable table of every quiz the
// student has actually completed, distinct from the combined quiz+
// assessment "Assessment Results" page (/results, StudentResult.js).
// Reuses the existing Submission data (GET /api/submissions/student/:id,
// now JWT-scoped) and the existing QuizResultDetails.js page for
// question-by-question review — nothing here re-implements scoring or
// duplicates the quiz-taking/submission flow.
function StudentQuizResults() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);
  const [student, setStudent] = useState({ fullName: "", profileImage: "" });
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState(null);
  const [results, setResults] = useState([]);

  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadProfile();
    loadResults();
  }, []);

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
      // — a 403 here is shown as an inline "Payment Expired" state instead
      // of a hard redirect, matching StudentResult.js's own pattern. The
      // :studentId in the URL is only for readability — the backend now
      // identifies the student from the JWT, never from this param.
      const res = await API.get(`/submissions/student/${studentId}`, { skipPaymentRedirect: true });
      setResults(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.log(err);
      if (err.response?.status === 403) {
        setAccessError(err.response.data?.message || "Payment Expired");
      }
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  // ---- theme tokens ----
  const t = {
    page: darkMode ? COLORS.navy : COLORS.bg,
    surface: darkMode ? "rgba(255,255,255,0.06)" : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.04)" : COLORS.bg,
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.10)",
    text: darkMode ? COLORS.white : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "rgba(0,24,69,0.35)",
  };
  const fieldStyle = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };

  const scoreTone = (percent) => {
    if (percent === null || percent === undefined) return t.textFaint;
    if (percent >= 75) return "#10b981";
    if (percent >= 50) return "#f59e0b";
    return "#ef4444";
  };

  // Every raw submission -> one table row's worth of derived values. Same
  // total/percentage fallback StudentResult.js already uses (quiz.totalMarks
  // when set, otherwise the correct-answer ratio) so a quiz created before
  // totalMarks was reliably populated still shows a sensible percentage.
  const rows = useMemo(() => {
    return results.map((r) => {
      const answers = r.answers || [];
      const correctCount = answers.filter((a) => a.selectedAnswer && a.selectedAnswer === a.correctAnswer).length;
      const wrongCount = answers.length - correctCount;
      const total = r.quiz?.totalMarks || answers.length;
      const percent = total > 0 ? Math.round((r.score / total) * 100) : null;
      const classLabel = r.grade ? `${r.grade}${r.classType ? ` – ${r.classType}` : ""}` : "-";
      return {
        id: r._id,
        quizTitle: r.quiz?.title || "Quiz",
        subject: r.subject || r.quiz?.subject || "-",
        classLabel,
        date: r.createdAt,
        obtained: r.score,
        total,
        percent,
        correctCount,
        wrongCount,
        status: "Completed",
      };
    });
  }, [results]);

  const subjects = useMemo(() => [...new Set(rows.map((r) => r.subject).filter(Boolean))].sort(), [rows]);
  const classes = useMemo(() => [...new Set(rows.map((r) => r.classLabel).filter(Boolean))].sort(), [rows]);

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (subjectFilter && r.subject !== subjectFilter) return false;
      if (classFilter && r.classLabel !== classFilter) return false;
      if (statusFilter && r.status !== statusFilter) return false;
      if (search && !r.quizTitle.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [rows, subjectFilter, classFilter, statusFilter, search]);

  // Summary cards reflect the student's FULL completed history, not the
  // currently-filtered table — only the table itself reacts to filters.
  const summary = useMemo(() => {
    const percents = rows.map((r) => r.percent).filter((p) => p !== null);
    const average = percents.length ? Math.round(percents.reduce((a, b) => a + b, 0) / percents.length) : 0;
    const best = percents.length ? Math.max(...percents) : 0;
    return { total: rows.length, average, best, completed: rows.length };
  }, [rows]);

  const statCards = [
    { label: "Total Quizzes", value: summary.total, icon: JournalText, color: "#4f46e5" },
    { label: "Average Score", value: `${summary.average}%`, icon: GraphUp, highlight: true },
    { label: "Best Score", value: `${summary.best}%`, icon: TrophyFill, color: "#10b981" },
    { label: "Completed", value: summary.completed, icon: CheckCircleFill, color: "#0ea5e9" },
  ];

  const hasActiveFilters = subjectFilter || classFilter || statusFilter || search;

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <StudentSidebar />

      <div className="flex-grow-1" style={{ background: t.page, minHeight: "100vh", overflowY: "auto", height: "100vh" }}>
        <div className="px-5">
          <StudentTopBar darkMode={darkMode} student={student} title="Quiz Results" subtitle="View your completed quiz results and performance" />
        </div>

        <div className="container-fluid px-5 pt-4 pb-5">
          {loading ? (
            <div className="text-center py-5" style={{ color: t.textMuted }}>Loading quiz results...</div>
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
              {/* ================= SUMMARY CARDS ================= */}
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

              {rows.length === 0 ? (
                /* ================= EMPTY STATE ================= */
                <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  <PatchQuestionFill size={40} color={t.textFaint} className="mb-3" />
                  <h6 className="fw-bold mb-1" style={{ color: t.text }}>No quiz results yet</h6>
                  <small style={{ color: t.textMuted }}>Complete a quiz from your enrolled classes to see your results here.</small>
                </div>
              ) : (
                <>
                  {/* ================= FILTERS ================= */}
                  <div className="rounded-4 p-3 mb-4 d-flex flex-wrap align-items-center gap-2" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                    <div className="position-relative" style={{ minWidth: 220 }}>
                      <Search className="position-absolute" size={13} style={{ top: "50%", left: 14, transform: "translateY(-50%)", color: t.textMuted }} />
                      <input
                        type="text"
                        className="form-control rounded-pill ps-4"
                        placeholder="Search quiz name..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        style={{ ...fieldStyle, fontSize: 12.5, paddingLeft: 30 }}
                      />
                    </div>

                    <select className="form-select rounded-pill" style={{ ...fieldStyle, width: "auto", fontSize: 12.5 }} value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
                      <option value="">All subjects</option>
                      {subjects.map((s) => (<option key={s} value={s}>{s}</option>))}
                    </select>

                    <select className="form-select rounded-pill" style={{ ...fieldStyle, width: "auto", fontSize: 12.5 }} value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
                      <option value="">All classes</option>
                      {classes.map((c) => (<option key={c} value={c}>{c}</option>))}
                    </select>

                    <select className="form-select rounded-pill" style={{ ...fieldStyle, width: "auto", fontSize: 12.5 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                      <option value="">All statuses</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </div>

                  {/* ================= RESULTS TABLE ================= */}
                  <div className="rounded-4 p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                    {filteredRows.length === 0 ? (
                      <div className="text-center py-4" style={{ color: t.textFaint, fontSize: 13 }}>
                        No results match {hasActiveFilters ? "these filters" : "your search"}.
                      </div>
                    ) : (
                      <div className="table-responsive">
                        <table className="table align-middle mb-0" style={{ fontSize: 12.5 }}>
                          <thead>
                            <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                              {["Quiz", "Subject", "Class", "Date", "Score", "Percentage", "Correct", "Wrong", "Status", "Action"].map((h) => (
                                <th key={h} style={{ color: t.textMuted, fontWeight: 700, fontSize: 11, textTransform: "uppercase", border: "none" }}>{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {filteredRows.map((r) => (
                              <tr key={r.id} style={{ borderBottom: `1px solid ${t.border}` }}>
                                <td className="text-truncate" style={{ color: t.text, fontWeight: 600, maxWidth: 200 }} title={r.quizTitle}>{r.quizTitle}</td>
                                <td style={{ color: t.textMuted }}>{r.subject}</td>
                                <td style={{ color: t.textMuted }}>{r.classLabel}</td>
                                <td style={{ color: t.textMuted }}>{r.date ? new Date(r.date).toLocaleDateString() : "-"}</td>
                                <td style={{ color: t.textMuted }}>{r.obtained}/{r.total}</td>
                                <td style={{ color: r.percent !== null ? scoreTone(r.percent) : t.textFaint, fontWeight: 700 }}>
                                  {r.percent !== null ? `${r.percent}%` : "—"}
                                </td>
                                <td style={{ color: "#10b981", fontWeight: 700 }}>{r.correctCount}</td>
                                <td style={{ color: "#ef4444", fontWeight: 700 }}>{r.wrongCount}</td>
                                <td>
                                  <span className="rounded-pill px-2 py-1 fw-bold d-inline-flex align-items-center gap-1" style={{ background: "#10b9811f", color: "#10b981", fontSize: 11 }}>
                                    <CheckCircleFill size={9} /> {r.status}
                                  </span>
                                </td>
                                <td>
                                  <button
                                    className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-1"
                                    style={{ background: COLORS.navy, color: COLORS.white, fontSize: 11.5, padding: "6px 14px" }}
                                    // Tells the details page where to go
                                    // back to — it used to always return to
                                    // Exam Results, even when opened from here.
                                    onClick={() =>
                                      navigate(`/quiz-result/${r.id}`, {
                                        state: { from: "/student-quiz-results", fromLabel: "Quiz Results" },
                                      })
                                    }
                                  >
                                    <Eye size={11} /> View Result
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default StudentQuizResults;
