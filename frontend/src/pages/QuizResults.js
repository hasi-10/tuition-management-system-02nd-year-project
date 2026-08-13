import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  TrophyFill,
  CheckCircleFill,
  XCircleFill,
  BookHalf,
  ClockHistory,
  HourglassSplit,
  JournalText,
  ArrowLeft,
  ArrowRight,
} from "react-bootstrap-icons";

// Brand palette
const COLORS = {
  primary: "#FF9204", // orange
  navy: "#001845", // secondary 1
  bg: "#F8FAFC", // secondary 2
  white: "#FFFFFF", // secondary 3
};

function QuizResults() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  const location = useLocation();
  const result = location.state;

  const dark = {
    page: "#12161c",
    card: "#1c2129",
    subCard: "#232a34",
    border: "#2c333d",
    text: "#ffffff",
    textMuted: "#a9b2bd",
  };

  if (!result) {
    return (
      <div
        className="container-fluid p-0"
        style={{
          background: darkMode ? dark.page : COLORS.bg,
          minHeight: "100vh",
        }}
      >
        <div
          className="d-flex align-items-center justify-content-center px-3"
          style={{ minHeight: "100vh" }}
        >
          <div
            className="text-center mx-auto"
            style={{
              background: darkMode ? dark.card : COLORS.white,
              maxWidth: "440px",
              width: "100%",
              borderRadius: "28px",
              overflow: "hidden",
              boxShadow: darkMode
                ? "none"
                : "0 16px 40px rgba(0,24,69,0.10)",
              border: darkMode ? `1px solid ${dark.border}` : "none",
            }}
          >
            <div
              className="px-4 pt-5 pb-4"
              style={{
                background: darkMode
                  ? "linear-gradient(180deg, rgba(255,146,4,0.10), transparent)"
                  : "linear-gradient(180deg, #FFF6EA, #FFFFFF)",
              }}
            >
              <div
                className="d-inline-flex align-items-center justify-content-center rounded-circle mb-3"
                style={{
                  width: "60px",
                  height: "60px",
                  background: darkMode ? "rgba(255,146,4,0.15)" : "#FFE9CC",
                }}
              >
                <HourglassSplit size={28} color={COLORS.primary} />
              </div>

              <div
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  letterSpacing: "3px",
                  color: COLORS.primary,
                }}
              >
                ALMOST THERE
              </div>

              <h2
                className="fw-bold mt-1 mb-2"
                style={{ color: darkMode ? dark.text : COLORS.navy }}
              >
                Ran out of time
              </h2>

              <p
                className="mb-0 px-2"
                style={{
                  fontSize: "14px",
                  color: darkMode ? dark.textMuted : "#5b6675",
                }}
              >
                No worries — this happens. The quiz auto-submitted when the
                timer ran out. You can head back and give it another go
                whenever you're ready.
              </p>
            </div>

            <div className="px-4 pb-4 d-flex flex-column gap-2">
              <button
                className="w-100 fw-bold rounded-pill border-0 d-flex align-items-center justify-content-center gap-2"
                style={{
                  fontSize: "15px",
                  padding: "13px 24px",
                  background: COLORS.primary,
                  color: COLORS.white,
                  boxShadow: "0 8px 20px rgba(255,146,4,0.30)",
                }}
                onClick={() => navigate("/mycourses")}
              >
                Back to my courses
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const percentage = Math.round((result.score / result.total) * 100);
  const correctPct = Math.round((result.correct / result.total) * 100);
  const wrongPct = 100 - correctPct;

  let performance = "";
  let performanceColor = COLORS.primary;
  let performanceBg = "#FFE9CC";

  if (percentage >= 90) {
    performance = "Excellent!";
    performanceColor = "#1a9c5c";
    performanceBg = "#E4F7EC";
  } else if (percentage >= 75) {
    performance = "Great job!";
    performanceColor = COLORS.primary;
    performanceBg = "#FFE9CC";
  } else if (percentage >= 50) {
    performance = "Good attempt!";
    performanceColor = "#b07600";
    performanceBg = "#FDF1D6";
  } else {
    performance = "Keep practicing!";
    performanceColor = "#c94040";
    performanceBg = "#FBE7E7";
  }

  const statCards = [
    {
      icon: <CheckCircleFill size={18} color="#1a9c5c" />,
      iconBg: "#E4F7EC",
      label: "Correct",
      value: result.correct,
    },
    {
      icon: <XCircleFill size={18} color="#c94040" />,
      iconBg: "#FBE7E7",
      label: "Wrong",
      value: result.wrong,
    },
    {
      icon: <BookHalf size={18} color={COLORS.primary} />,
      iconBg: "#FFE9CC",
      label: "Subject",
      value: result.subject,
    },
    {
      icon: <ClockHistory size={18} color={COLORS.navy} />,
      iconBg: "#E6EAF2",
      label: "Time taken",
      value: result.timeTaken,
    },
  ];

  return (
    <div
      className="container-fluid p-0"
      style={{
        background: darkMode ? dark.page : COLORS.bg,
        minHeight: "100vh",
      }}
    >
      {/* ================= BODY ================= */}
      <div className="container py-5">
        <div
          className="quiz-result-card mx-auto"
          style={{
            background: darkMode ? dark.card : COLORS.white,
            maxWidth: "620px",
            borderRadius: "28px",
            overflow: "hidden",
            boxShadow: darkMode ? "none" : "0 16px 40px rgba(0,24,69,0.10)",
            border: darkMode ? `1px solid ${dark.border}` : "none",
          }}
        >
          {/* ================= HERO ================= */}
          <div
            className="text-center px-4 pt-5 pb-4"
            style={{
              background: darkMode
                ? "linear-gradient(180deg, rgba(255,146,4,0.10), transparent)"
                : "linear-gradient(180deg, #FFF6EA, #FFFFFF)",
            }}
          >
            <div
              className="d-inline-flex align-items-center justify-content-center rounded-circle mb-3"
              style={{
                width: "52px",
                height: "52px",
                background: darkMode ? "rgba(255,146,4,0.15)" : "#FFE9CC",
              }}
            >
              <TrophyFill size={24} color={COLORS.primary} />
            </div>

            <div
              style={{
                fontSize: "11px",
                fontWeight: 700,
                letterSpacing: "3px",
                color: COLORS.primary,
              }}
            >
              QUIZ COMPLETED
            </div>

            <h2
              className="fw-bold mt-1 mb-4"
              style={{ color: darkMode ? dark.text : COLORS.navy }}
            >
              {result.subject}
            </h2>

            {/* Circular progress ring */}
            <div
              className="mx-auto position-relative d-flex align-items-center justify-content-center"
              style={{
                width: "168px",
                height: "168px",
                borderRadius: "50%",
                background: `conic-gradient(${COLORS.primary} ${
                  percentage * 3.6
                }deg, ${darkMode ? dark.subCard : "#EEF1F6"} 0deg)`,
              }}
            >
              <div
                className="rounded-circle d-flex flex-column align-items-center justify-content-center"
                style={{
                  width: "138px",
                  height: "138px",
                  background: darkMode ? dark.card : COLORS.white,
                }}
              >
                <h1
                  className="fw-bold mb-0"
                  style={{ color: COLORS.navy, fontSize: "38px" }}
                >
                  {percentage}%
                </h1>
                <div
                  className="fw-bold"
                  style={{
                    color: darkMode ? dark.textMuted : "#5b6675",
                    fontSize: "13px",
                  }}
                >
                  {result.score} / {result.total} pts
                </div>
              </div>
            </div>

            <span
              className="d-inline-block fw-bold rounded-pill mt-4 px-3 py-2"
              style={{
                fontSize: "14px",
                color: performanceColor,
                background: performanceBg,
              }}
            >
              {performance}
            </span>
          </div>

          {/* ================= ACCURACY BAR ================= */}
          <div className="px-4 px-md-5 pt-2">
            <div className="d-flex justify-content-between mb-2">
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 600,
                  color: darkMode ? dark.textMuted : "#5b6675",
                }}
              >
                Accuracy
              </span>
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  color: darkMode ? dark.text : COLORS.navy,
                }}
              >
                {correctPct}%
              </span>
            </div>
            <div
              className="d-flex w-100 overflow-hidden"
              style={{ height: "8px", borderRadius: "99px" }}
            >
              <div style={{ width: `${correctPct}%`, background: "#1a9c5c" }} />
              <div style={{ width: `${wrongPct}%`, background: "#e6e9ef" }} />
            </div>
          </div>

          {/* ================= RESULT STATS ================= */}
          <div className="px-4 px-md-5 py-4">
            <div className="row g-2">
              {statCards.map((stat, i) => (
                <div className="col-6" key={i}>
                  <div
                    className="d-flex align-items-center rounded-4 p-3 h-100"
                    style={{
                      background: darkMode ? dark.subCard : COLORS.bg,
                    }}
                  >
                    <div
                      className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                      style={{
                        width: "36px",
                        height: "36px",
                        background: stat.iconBg,
                      }}
                    >
                      {stat.icon}
                    </div>
                    <div className="ms-3" style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: "11px",
                          fontWeight: 600,
                          color: darkMode ? dark.textMuted : "#5b6675",
                        }}
                      >
                        {stat.label}
                      </div>
                      <div
                        className="fw-bold text-truncate"
                        style={{
                          color: darkMode ? dark.text : COLORS.navy,
                          fontSize: "15px",
                        }}
                      >
                        {stat.value}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ================= BUTTONS ================= */}
          <div
            className="d-flex flex-column gap-2 px-4 px-md-5 pb-4"
            style={{ borderTop: `1px solid ${darkMode ? dark.border : "#eef1f6"}` }}
          >
            <button
              className="fw-bold rounded-pill border-0 d-flex align-items-center justify-content-center gap-2 mt-4"
              style={{
                fontSize: "15px",
                padding: "13px 24px",
                background: COLORS.primary,
                color: COLORS.white,
                boxShadow: "0 8px 20px rgba(255,146,4,0.30)",
              }}
              onClick={() => navigate("/mycourses")}
            >
              Back to my courses
              <ArrowRight size={15} />
            </button>

            <button
              className="fw-bold rounded-pill border-0 d-flex align-items-center justify-content-center gap-2"
              style={{
                fontSize: "15px",
                padding: "13px 24px",
                background: darkMode ? dark.subCard : COLORS.bg,
                color: darkMode ? dark.text : COLORS.navy,
              }}
              onClick={() =>
                navigate("/quiz-review", {
                  state: {
                    score: result.score,
                    total: result.total,
                    correct: result.correct,
                    wrong: result.wrong,
                    subject: result.subject,
                    questions: result.questions,
                  },
                })
              }
            >
              <JournalText size={15} />
              Review answers
            </button>
          </div>
        </div>

        {/* ================= BACK BUTTON ================= */}
        <div
          className="d-flex justify-content-center mt-4"
          style={{ maxWidth: "620px", margin: "0 auto" }}
        >
          <button
            className="fw-bold border-0 d-flex align-items-center gap-2"
            style={{
              fontSize: "14px",
              padding: "8px 4px",
              background: "transparent",
              color: darkMode ? dark.textMuted : "#5b6675",
            }}
            onClick={() => navigate("/mycourses")}
          >
            <ArrowLeft size={14} />
            Back
          </button>
        </div>
      </div>

      <style>{`
        .quiz-result-card {
          animation: quizResultFadeIn 0.35s ease-out;
        }
        @keyframes quizResultFadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

export default QuizResults;