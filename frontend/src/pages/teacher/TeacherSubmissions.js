import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import API from "../../services/api";
import {
  ArrowLeft,
  People,
  GraphUp,
  Trophy,
  ArrowDownCircle,
} from "react-bootstrap-icons";

// Brand palette — only these four colors are used anywhere in this file.
// Orange marks the single headline stat (Total submissions). Navy is the
// second accent used for score chips and icon circles. No black.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function TeacherSubmissions() {
  const { quizId } = useParams();
  const navigate = useNavigate();

  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSubmissions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchSubmissions = async () => {
    setLoading(true);
    try {
      const res = await API.get(`/submissions/${quizId}`);
      setSubmissions(res.data);
    } catch (err) {
      console.log(err);
    } finally {
      setLoading(false);
    }
  };

  const getPercentage = (submission) =>
    Math.round((submission.score / submission.answers.length) * 100);

  const percentages = submissions.map(getPercentage);
  const average = percentages.length
    ? Math.round(percentages.reduce((a, b) => a + b, 0) / percentages.length)
    : 0;
  const highest = percentages.length ? Math.max(...percentages) : 0;
  const lowest = percentages.length ? Math.min(...percentages) : 0;

  const t = {
    page: COLORS.bg,
    surface: COLORS.white,
    surfaceSoft: COLORS.bg,
    border: "rgba(0,24,69,0.10)",
    text: COLORS.navy,
    textMuted: "rgba(0,24,69,0.55)",
    textFaint: "rgba(0,24,69,0.35)",
  };

  const scoreTone = (pct) => {
    if (pct >= 75) return { bg: COLORS.navy, color: COLORS.white };
    if (pct >= 50) return { bg: "rgba(0,24,69,0.14)", color: COLORS.navy };
    return { bg: t.surfaceSoft, color: t.textMuted };
  };

  const statCards = [
    { label: "Total submissions", value: submissions.length, icon: People, highlight: true },
    { label: "Average score", value: `${average}%`, icon: GraphUp },
    { label: "Highest score", value: `${highest}%`, icon: Trophy },
    { label: "Lowest score", value: `${lowest}%`, icon: ArrowDownCircle },
  ];

  return (
    <div className="container-fluid py-4" style={{ background: t.page, minHeight: "100vh" }}>
      <div className="container" style={{ maxWidth: "900px" }}>
        <button
          className="btn rounded-pill mb-4 border-0 d-flex align-items-center gap-2 fw-bold"
          style={{
            background: t.surface,
            color: t.text,
            border: `1px solid ${t.border}`,
            fontSize: "13px",
            padding: "9px 20px",
            width: "fit-content",
          }}
          onClick={() => navigate("/teacher-quizzes")}
        >
          <ArrowLeft size={14} />
          Back
        </button>

        <h2 className="fw-bold mb-4" style={{ color: t.text }}>
          Quiz submissions
        </h2>

        {/* ================= STAT STRIP ================= */}
        <div className="row g-3 mb-4">
          {statCards.map((card, i) => (
            <div className="col-6 col-lg-3" key={i}>
              <div
                className="rounded-4 p-3 h-100"
                style={{
                  background: card.highlight ? COLORS.primary : t.surface,
                  border: card.highlight ? "none" : `1px solid ${t.border}`,
                }}
              >
                <div
                  className="d-flex align-items-center justify-content-center rounded-circle mb-3"
                  style={{
                    width: "36px",
                    height: "36px",
                    background: card.highlight ? "rgba(255,255,255,0.20)" : t.surfaceSoft,
                  }}
                >
                  <card.icon size={16} color={card.highlight ? COLORS.white : COLORS.navy} />
                </div>
                <div
                  style={{
                    fontSize: "11.5px",
                    fontWeight: 600,
                    color: card.highlight ? "rgba(255,255,255,0.85)" : t.textMuted,
                  }}
                  className="mb-1"
                >
                  {card.label}
                </div>
                <div
                  className="fw-bold"
                  style={{ fontSize: "20px", color: card.highlight ? COLORS.white : t.text }}
                >
                  {card.value}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* ================= SUBMISSIONS LIST ================= */}
        <div
          className="rounded-4 p-4"
          style={{ background: t.surface, border: `1px solid ${t.border}` }}
        >
          <h6 className="fw-bold mb-3" style={{ color: t.text }}>
            Student results
          </h6>

          {loading ? (
            <div className="text-center py-4" style={{ color: t.textMuted, fontSize: "13px" }}>
              Loading submissions...
            </div>
          ) : submissions.length === 0 ? (
            <div className="text-center py-5">
              <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                No submissions yet
              </h6>
              <p style={{ color: t.textMuted, fontSize: "13px" }}>
                Results will appear here once students attempt this quiz.
              </p>
            </div>
          ) : (
            <div className="d-flex flex-column">
              {submissions.map((submission, i) => {
                const pct = getPercentage(submission);
                const tone = scoreTone(pct);
                return (
                  <div
                    key={submission._id}
                    className="d-flex align-items-center justify-content-between py-3"
                    style={{
                      borderBottom:
                        i < submissions.length - 1 ? `1px solid ${t.border}` : "none",
                    }}
                  >
                    <div className="d-flex align-items-center gap-3">
                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center fw-bold flex-shrink-0"
                        style={{
                          width: "34px",
                          height: "34px",
                          background: t.surfaceSoft,
                          color: t.text,
                          fontSize: "13px",
                        }}
                      >
                        {submission.studentName?.charAt(0) || "S"}
                      </div>
                      <div>
                        <div className="fw-bold" style={{ fontSize: "13.5px", color: t.text }}>
                          {submission.studentName}
                        </div>
                        {submission.studentEmail && (
                          <div style={{ fontSize: "11.5px", color: t.textMuted }}>
                            {submission.studentEmail}
                          </div>
                        )}
                        {/* Submission has no `submittedAt` field — its date comes
                            from the schema's timestamps (`createdAt`). Reading
                            submittedAt produced "Invalid Date" on every row. */}
                        <div style={{ fontSize: "11.5px", color: t.textMuted }}>
                          {submission.createdAt
                            ? new Date(submission.createdAt).toLocaleString()
                            : "—"}
                        </div>
                      </div>
                    </div>

                    <div className="d-flex align-items-center gap-3">
                      <div style={{ fontSize: "13px", color: t.textMuted }}>
                        {submission.score}/{submission.answers.length}
                      </div>
                      <div
                        className="rounded-pill fw-bold px-3 py-1"
                        style={{ background: tone.bg, color: tone.color, fontSize: "12px" }}
                      >
                        {pct}%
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
  );
}

export default TeacherSubmissions;