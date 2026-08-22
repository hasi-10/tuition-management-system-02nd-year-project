import React, { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import StudentSidebar from "../components/StudentSlidebar";
import StudentTopBar from "../components/StudentTopBar";
import API from "../services/api";
import {
  ArrowLeft,
  CheckCircleFill,
  XCircleFill,
  PatchQuestionFill,
  CalendarMonth,
  ExclamationTriangleFill,
} from "react-bootstrap-icons";

// Brand palette — matches every other student page.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

// Student Quiz Result Review — read-only detail for ONE specific quiz
// attempt (GET /api/submissions/:id/review). This is purely a result
// review: no retake, no re-submit button anywhere on this page. Reuses
// the same Submission/Quiz data the quiz-taking flow already saved —
// nothing here re-scores a question or recalculates the quiz total.
// Kept entirely separate from the manual Assessment/Marks module.
function QuizResultDetails() {
  const { submissionId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  // Where "Back" returns to. This page is reachable from BOTH Quiz Results
  // and Exam Results, but always navigated to /results — so opening a quiz
  // from Quiz Results and pressing Back dumped the student on Exam Results.
  // The opener now says where it came from; /results stays the default for
  // any caller that doesn't (and for a directly-pasted URL).
  const backTo = location.state?.from || "/student-quiz-results";
  const backLabel = location.state?.fromLabel || "Quiz Results";
  const [darkMode, setDarkMode] = useState(false);
  const [student, setStudent] = useState({ fullName: "", profileImage: "" });
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState(null);
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState("all"); // all | correct | wrong

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadProfile();
    loadReview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submissionId]);

  const loadProfile = async () => {
    try {
      const email = localStorage.getItem("email");
      const res = await API.get(`/auth/profile/${email}`);
      setStudent(res.data.data);
    } catch (err) {
      console.log(err);
    }
  };

  const loadReview = async () => {
    setLoading(true);
    setAccessError(null);
    try {
      const studentId = localStorage.getItem("userId");
      // Opts out of the global payment-expired redirect (see services/api.js),
      // same pattern used on the Results page — a 403 (either payment-expired
      // or "not your result") shows inline instead of redirecting away.
      const res = await API.get(`/submissions/${submissionId}/review`, {
        params: { studentId },
        skipPaymentRedirect: true,
      });
      setData(res.data?.data || null);
    } catch (err) {
      console.log(err);
      setAccessError(err.response?.data?.message || "This result could not be loaded.");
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

  const questions = useMemo(() => data?.questions || [], [data]);

  // Filtering happens entirely on the already-loaded `questions` array —
  // no extra request is made per tab/question.
  const visibleQuestions = useMemo(() => {
    if (filter === "correct") return questions.filter((q) => q.isCorrect);
    if (filter === "wrong") return questions.filter((q) => !q.isCorrect);
    return questions;
  }, [questions, filter]);

  const filterTabs = [
    { key: "all", label: "All", count: questions.length },
    { key: "correct", label: "Correct", count: questions.filter((q) => q.isCorrect).length },
    { key: "wrong", label: "Wrong", count: questions.filter((q) => !q.isCorrect).length },
  ];

  const answerLabel = (letter, text) => (text ? (letter ? `${letter}. ${text}` : text) : "Not answered");

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <StudentSidebar />

      <div className="flex-grow-1" style={{ background: t.page, minHeight: "100vh", overflowY: "auto", height: "100vh" }}>
        <div className="px-5">
          <StudentTopBar darkMode={darkMode} student={student} title="Quiz Result Review" subtitle="Review your answers, question by question" />
        </div>

        <div className="container-fluid px-5 pt-4 pb-5">
          <button
            className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-2 mb-3"
            style={{ background: t.surfaceSoft, color: t.text, fontSize: 12.5, padding: "8px 16px" }}
            onClick={() => navigate(backTo)}
          >
            <ArrowLeft size={13} /> Back to {backLabel}
          </button>

          {loading ? (
            <div className="text-center py-5" style={{ color: t.textMuted }}>Loading result…</div>
          ) : accessError ? (
            <div className="rounded-4 p-4 text-center" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <div className="rounded-circle d-inline-flex align-items-center justify-content-center mb-3" style={{ width: 64, height: 64, background: "rgba(239,68,68,0.12)" }}>
                <ExclamationTriangleFill size={28} color="#ef4444" />
              </div>
              <h6 className="fw-bold mb-2" style={{ color: t.text }}>Couldn't load this result</h6>
              <p style={{ color: t.textMuted, fontSize: 13.5 }}>{accessError}</p>
            </div>
          ) : !data ? null : (
            <>
              {/* ================= RESULT SUMMARY ================= */}
              <div className="rounded-4 p-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                <div className="d-flex align-items-center gap-2 mb-1">
                  <PatchQuestionFill size={16} color="#0ea5e9" />
                  <h5 className="fw-bold mb-0" style={{ color: t.text }}>{data.quizTitle}</h5>
                </div>
                <div className="d-flex flex-wrap gap-3 mb-3" style={{ fontSize: 12.5, color: t.textMuted }}>
                  <span>{data.subject}{data.grade ? ` · ${data.grade}${data.classType ? ` (${data.classType})` : ""}` : ""}</span>
                  <span>{data.assessmentType}</span>
                  <span className="d-flex align-items-center gap-1">
                    <CalendarMonth size={12} /> {data.attemptDate ? new Date(data.attemptDate).toLocaleDateString() : "-"}
                  </span>
                </div>
                <div className="row g-2 text-center">
                  {[
                    { label: "Score", value: `${data.score}/${data.total}` },
                    { label: "Percentage", value: `${data.percentage}%` },
                    { label: "Total Questions", value: data.totalQuestions },
                    { label: "Correct", value: data.correctCount },
                    { label: "Wrong", value: data.wrongCount },
                    { label: "Time Taken", value: data.timeTaken || "—" },
                  ].map((tile, i) => (
                    <div className="col-6 col-md" key={i}>
                      <div className="rounded-4 py-3" style={{ background: t.surfaceSoft }}>
                        <div style={{ fontSize: 11, fontWeight: 600, color: t.textMuted }} className="mb-1">{tile.label}</div>
                        <div className="fw-bold" style={{ fontSize: 18, color: t.text }}>{tile.value}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* ================= QUESTION NAVIGATION ================= */}
              <div className="d-flex gap-2 mb-3 flex-wrap">
                {filterTabs.map((tab) => {
                  const active = filter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                      style={{
                        background: active ? COLORS.primary : t.surfaceSoft,
                        color: active ? COLORS.white : t.text,
                        fontSize: 12.5,
                        padding: "8px 16px",
                      }}
                      onClick={() => setFilter(tab.key)}
                    >
                      {tab.label}
                      <span
                        className="rounded-pill d-inline-flex align-items-center justify-content-center"
                        style={{
                          minWidth: 20,
                          height: 20,
                          fontSize: 11,
                          padding: "0 5px",
                          background: active ? "rgba(255,255,255,0.25)" : "rgba(0,24,69,0.08)",
                        }}
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* ================= QUESTION REVIEW ================= */}
              {visibleQuestions.length === 0 ? (
                <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                  <small style={{ color: t.textFaint }}>No {filter === "all" ? "" : filter} questions to show.</small>
                </div>
              ) : (
                visibleQuestions.map((q) => (
                  <div key={q.number} className="rounded-4 p-4 mb-3" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                    <div className="d-flex justify-content-between align-items-start mb-2 gap-2">
                      <h6 className="fw-bold mb-0" style={{ color: t.text }}>Question {q.number}</h6>
                      <span
                        className={`badge rounded-pill d-flex align-items-center gap-1 ${q.isCorrect ? "bg-success-subtle text-success" : "bg-danger-subtle text-danger"}`}
                        style={{ fontSize: 12, padding: "6px 10px" }}
                      >
                        {q.isCorrect ? <CheckCircleFill size={11} /> : <XCircleFill size={11} />}
                        {q.isCorrect ? "Correct" : "Wrong"}
                      </span>
                    </div>

                    <p className="mb-3" style={{ color: t.text, fontSize: 14.5 }}>{q.question}</p>

                    <div className="row g-2 mb-2">
                      <div className="col-md-6">
                        <div className={`rounded-3 p-3 h-100 ${q.isCorrect ? "bg-success-subtle" : "bg-danger-subtle"}`}>
                          <div className={`mb-1 ${q.isCorrect ? "text-success" : "text-danger"}`} style={{ fontSize: 11, fontWeight: 600 }}>Your Answer</div>
                          <div className={`fw-bold ${q.isCorrect ? "text-success" : "text-danger"}`} style={{ fontSize: 13.5 }}>
                            {answerLabel(q.selectedLetter, q.selectedAnswer)}
                          </div>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div className="rounded-3 p-3 h-100 bg-success-subtle">
                          <div className="mb-1 text-success" style={{ fontSize: 11, fontWeight: 600 }}>Correct Answer</div>
                          <div className="fw-bold text-success" style={{ fontSize: 13.5 }}>
                            {answerLabel(q.correctLetter, q.correctAnswer)}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div style={{ fontSize: 12.5, color: t.textMuted }}>
                      Marks: <strong style={{ color: t.text }}>{q.marksAwarded}/{q.marksPossible}</strong>
                    </div>
                  </div>
                ))
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default QuizResultDetails;
