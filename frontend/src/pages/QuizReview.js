import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  CheckCircleFill,
  XCircleFill,
  FileEarmarkArrowDown,
  ArrowLeft,
  ArrowRight,
  BarChartFill,
  TrophyFill,
  ListUl,
} from "react-bootstrap-icons";
import jsPDF from "jspdf";

// Brand palette
const COLORS = {
  primary: "#FF9204", // orange
  navy: "#001845", // secondary 1
  bg: "#F8FAFC", // secondary 2
  white: "#FFFFFF", // secondary 3
};

function QuizReview() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  const location = useLocation();

  const reviewData = location.state || {
    score: 8,
    total: 10,
    correct: 8,
    wrong: 2,
    subject: "Geography",
    questions: [
      {
        question: "Which is the capital of Sri Lanka?",
        userAnswer: "Colombo",
        correctAnswer: "Colombo",
      },
      {
        question: "Which is the longest river in Sri Lanka?",
        userAnswer: "Kelani River",
        correctAnswer: "Mahaweli River",
      },
      {
        question: "Sri Lanka belongs to which continent?",
        userAnswer: "Asia",
        correctAnswer: "Asia",
      },
    ],
  };

  const percentage = Math.round((reviewData.correct / reviewData.total) * 100);

  const [filter, setFilter] = useState("all"); // all | correct | wrong

  const numberedQuestions = useMemo(
    () =>
      (reviewData.questions || []).map((q, i) => ({
        ...q,
        number: i + 1,
        isCorrect: q.userAnswer === q.correctAnswer,
      })),
    [reviewData.questions]
  );

  const visibleQuestions = numberedQuestions.filter((q) => {
    if (filter === "correct") return q.isCorrect;
    if (filter === "wrong") return !q.isCorrect;
    return true;
  });

  const filterTabs = [
    { key: "all", label: "All", count: numberedQuestions.length },
    {
      key: "correct",
      label: "Correct",
      count: numberedQuestions.filter((q) => q.isCorrect).length,
    },
    {
      key: "wrong",
      label: "Wrong",
      count: numberedQuestions.filter((q) => !q.isCorrect).length,
    },
  ];

  const dark = {
    page: "#12161c",
    card: "#1c2129",
    subCard: "#232a34",
    border: "#2c333d",
    text: "#ffffff",
    textMuted: "#a9b2bd",
  };

  const handleDownloadPDF = () => {
    const pdf = new jsPDF();
    let y = 10;

    pdf.setFontSize(16);
    pdf.text("Quiz Review Report", 10, y);
    y += 10;

    pdf.setFontSize(12);
    pdf.text(`Subject: ${reviewData.subject}`, 10, y);
    y += 8;

    pdf.text(`Score: ${reviewData.correct}/${reviewData.total}`, 10, y);
    y += 8;

    pdf.text(`Accuracy: ${percentage}%`, 10, y);
    y += 12;

    pdf.text("Answers:", 10, y);
    y += 10;

    (reviewData.questions || []).forEach((q, index) => {
      pdf.setFontSize(11);

      pdf.text(`Q${index + 1}: ${q.question}`, 10, y);
      y += 6;

      pdf.setTextColor(0, 150, 0);
      pdf.text(`Your Answer: ${q.userAnswer}`, 10, y);
      y += 6;

      pdf.setTextColor(0, 0, 255);
      pdf.text(`Correct Answer: ${q.correctAnswer}`, 10, y);
      y += 10;

      pdf.setTextColor(0, 0, 0);

      if (y > 270) {
        pdf.addPage();
        y = 10;
      }
    });

    pdf.save("quiz-review.pdf");
  };

  const summaryTiles = [
    { label: "Score", value: `${reviewData.correct}/${reviewData.total}` },
    { label: "Correct", value: reviewData.correct, color: "#1a9c5c" },
    { label: "Wrong", value: reviewData.wrong, color: "#c94040" },
    { label: "Accuracy", value: `${percentage}%`, color: COLORS.primary },
  ];

  let performance = "";
  let performanceMsg = "";
  if (percentage >= 90) {
    performance = "Excellent performance!";
    performanceMsg =
      "Outstanding work! You answered almost every question correctly.";
  } else if (percentage >= 75) {
    performance = "Great job!";
    performanceMsg = "Very good performance. Keep improving!";
  } else if (percentage >= 50) {
    performance = "Good attempt!";
    performanceMsg = "Good effort! Practice a little more.";
  } else {
    performance = "Keep practicing!";
    performanceMsg = "Review the lesson and try again for a better score.";
  }

  return (
    <div
      id="quiz-review-page"
      className="container-fluid p-0"
      style={{
        background: darkMode ? dark.page : COLORS.bg,
        minHeight: "100vh",
      }}
    >
      {/* ================= BODY ================= */}
      <div className="container py-5" style={{ maxWidth: "900px" }}>
        <div
          className="text-center mb-2"
          style={{
            fontSize: "12px",
            fontWeight: 700,
            letterSpacing: "3px",
            color: COLORS.primary,
          }}
        >
          {reviewData.subject}
        </div>

        <h1
          className="text-center fw-bold mb-5"
          style={{
            color: darkMode ? dark.text : COLORS.navy,
            fontSize: "36px",
          }}
        >
          Review your answers
        </h1>

        {/* ================= SUMMARY ================= */}
        <div
          className="rounded-4 mb-4 p-4"
          style={{
            background: darkMode ? dark.card : COLORS.white,
            boxShadow: darkMode ? "none" : "0 10px 30px rgba(0,24,69,0.08)",
            border: darkMode ? `1px solid ${dark.border}` : "none",
          }}
        >
          <div className="d-flex align-items-center gap-2 mb-4">
            <BarChartFill size={18} color={COLORS.primary} />
            <h5
              className="fw-bold mb-0"
              style={{ color: darkMode ? dark.text : COLORS.navy }}
            >
              Review summary
            </h5>
          </div>

          <div className="row g-3 text-center">
            {summaryTiles.map((tile, i) => (
              <div className="col-6 col-md-3" key={i}>
                <div
                  className="rounded-4 py-3"
                  style={{ background: darkMode ? dark.subCard : COLORS.bg }}
                >
                  <div
                    style={{
                      fontSize: "12px",
                      fontWeight: 600,
                      color: darkMode ? dark.textMuted : "#5b6675",
                    }}
                    className="mb-1"
                  >
                    {tile.label}
                  </div>
                  <div
                    className="fw-bold"
                    style={{
                      fontSize: "22px",
                      color: tile.color || (darkMode ? dark.text : COLORS.navy),
                    }}
                  >
                    {tile.value}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ================= FILTER TABS ================= */}
        <div className="d-flex align-items-center gap-2 mb-3 flex-wrap">
          <ListUl
            size={16}
            color={darkMode ? dark.textMuted : "#5b6675"}
            className="me-1"
          />
          {filterTabs.map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setFilter(tab.key)}
                className="fw-bold border-0 rounded-pill d-flex align-items-center gap-2"
                style={{
                  fontSize: "13px",
                  padding: "7px 16px",
                  background: active
                    ? COLORS.primary
                    : darkMode
                    ? dark.subCard
                    : COLORS.bg,
                  color: active
                    ? COLORS.white
                    : darkMode
                    ? dark.textMuted
                    : "#5b6675",
                }}
              >
                {tab.label}
                <span
                  className="rounded-pill d-inline-flex align-items-center justify-content-center"
                  style={{
                    minWidth: "20px",
                    height: "20px",
                    fontSize: "11px",
                    padding: "0 5px",
                    background: active
                      ? "rgba(255,255,255,0.25)"
                      : darkMode
                      ? "rgba(255,255,255,0.08)"
                      : "rgba(0,24,69,0.08)",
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
          <div
            className="rounded-4 text-center py-5 mb-4"
            style={{
              background: darkMode ? dark.card : COLORS.white,
              border: darkMode ? `1px solid ${dark.border}` : "none",
              color: darkMode ? dark.textMuted : "#5b6675",
            }}
          >
            No {filter === "correct" ? "correct" : "wrong"} answers to show.
          </div>
        ) : (
          visibleQuestions.map((item) => (
            <div
              key={item.number}
              className="rounded-4 mb-3 overflow-hidden"
              style={{
                background: darkMode ? dark.card : COLORS.white,
                boxShadow: darkMode ? "none" : "0 6px 18px rgba(0,24,69,0.06)",
                border: darkMode ? `1px solid ${dark.border}` : "none",
                borderLeft: `5px solid ${
                  item.isCorrect ? "#1a9c5c" : "#c94040"
                }`,
              }}
            >
              <div className="p-4">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h6
                    className="fw-bold mb-0"
                    style={{ color: darkMode ? dark.text : COLORS.navy }}
                  >
                    Question {item.number}
                  </h6>

                  <span
                    className="badge rounded-pill px-3 py-2 d-inline-flex align-items-center gap-1"
                    style={{
                      background: item.isCorrect ? "#E4F7EC" : "#FBE7E7",
                      color: item.isCorrect ? "#1a9c5c" : "#c94040",
                      fontWeight: 600,
                      fontSize: "12px",
                    }}
                  >
                    {item.isCorrect ? (
                      <CheckCircleFill size={12} />
                    ) : (
                      <XCircleFill size={12} />
                    )}
                    {item.isCorrect ? "Correct" : "Incorrect"}
                  </span>
                </div>

                <p
                  className="fw-bold mb-3"
                  style={{
                    color: darkMode ? dark.text : COLORS.navy,
                    fontSize: "15px",
                  }}
                >
                  {item.question}
                </p>

                <div className="row g-2">
                  <div className="col-md-6">
                    <div
                      className="rounded-4 p-3 h-100"
                      style={{
                        background: darkMode
                          ? dark.subCard
                          : item.isCorrect
                          ? "#F1FBF5"
                          : "#FDF2F2",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "11px",
                          fontWeight: 600,
                          color: darkMode ? dark.textMuted : "#5b6675",
                        }}
                        className="mb-1"
                      >
                        Your answer
                      </div>
                      <div
                        className="fw-bold"
                        style={{
                          fontSize: "14px",
                          color: item.isCorrect ? "#1a9c5c" : "#c94040",
                        }}
                      >
                        {item.userAnswer}
                      </div>
                    </div>
                  </div>

                  <div className="col-md-6">
                    <div
                      className="rounded-4 p-3 h-100"
                      style={{
                        background: darkMode ? dark.subCard : "#FFF6EA",
                      }}
                    >
                      <div
                        style={{
                          fontSize: "11px",
                          fontWeight: 600,
                          color: darkMode ? dark.textMuted : "#5b6675",
                        }}
                        className="mb-1"
                      >
                        Correct answer
                      </div>
                      <div
                        className="fw-bold"
                        style={{ fontSize: "14px", color: COLORS.primary }}
                      >
                        {item.correctAnswer}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}

        {/* ================= PERFORMANCE ================= */}
        <div
          className="rounded-4 mt-3 mb-4 p-4"
          style={{
            background: darkMode ? dark.card : COLORS.white,
            boxShadow: darkMode ? "none" : "0 10px 30px rgba(0,24,69,0.08)",
            border: darkMode ? `1px solid ${dark.border}` : "none",
          }}
        >
          <div className="d-flex align-items-center gap-2 mb-4">
            <TrophyFill size={18} color={COLORS.primary} />
            <h5
              className="fw-bold mb-0"
              style={{ color: darkMode ? dark.text : COLORS.navy }}
            >
              Performance analysis
            </h5>
          </div>

          <div
            className="w-100 overflow-hidden mb-2"
            style={{
              height: "10px",
              borderRadius: "99px",
              background: darkMode ? dark.subCard : "#EEF1F6",
            }}
          >
            <div
              style={{
                width: `${percentage}%`,
                height: "100%",
                background: COLORS.primary,
                borderRadius: "99px",
              }}
            />
          </div>

          <div className="d-flex justify-content-between mb-4">
            <span
              className="fw-bold"
              style={{
                fontSize: "13px",
                color: darkMode ? dark.textMuted : "#5b6675",
              }}
            >
              Accuracy
            </span>
            <span
              className="fw-bold"
              style={{ fontSize: "13px", color: COLORS.primary }}
            >
              {percentage}%
            </span>
          </div>

          <div
            className="rounded-4 p-4"
            style={{ background: darkMode ? dark.subCard : "#FFF6EA" }}
          >
            <h6
              className="fw-bold mb-1"
              style={{ color: darkMode ? dark.text : COLORS.navy }}
            >
              {performance}
            </h6>
            <p
              className="mb-0"
              style={{
                fontSize: "14px",
                color: darkMode ? dark.textMuted : "#5b6675",
              }}
            >
              {performanceMsg}
            </p>
          </div>
        </div>

        {/* ================= BACK LINK ================= */}
        <div className="d-flex justify-content-end mb-2">
          <button
            className="fw-bold border-0 d-flex align-items-center gap-2"
            style={{
              fontSize: "14px",
              padding: "8px 4px",
              background: "transparent",
              color: darkMode ? dark.textMuted : "#5b6675",
            }}
            onClick={() => navigate(-1)}
          >
            <ArrowLeft size={14} />
            Back
          </button>
        </div>

        {/* spacer so content isn't hidden behind the sticky action bar */}
        <div style={{ height: "84px" }} />
      </div>

      {/* ================= STICKY ACTION BAR ================= */}
      <div
        className="d-flex flex-wrap justify-content-center gap-2 py-3 px-3"
        style={{
          position: "sticky",
          bottom: 0,
          background: darkMode ? dark.card : COLORS.white,
          borderTop: `1px solid ${darkMode ? dark.border : "#e9edf3"}`,
          boxShadow: darkMode ? "none" : "0 -6px 20px rgba(0,24,69,0.06)",
        }}
      >
        <button
          className="fw-bold rounded-pill border-0 d-flex align-items-center gap-2"
          style={{
            fontSize: "14px",
            padding: "11px 24px",
            background: COLORS.primary,
            color: COLORS.white,
            boxShadow: "0 6px 16px rgba(255,146,4,0.30)",
          }}
          onClick={handleDownloadPDF}
        >
          <FileEarmarkArrowDown size={15} />
          Download PDF
        </button>

        <button
          className="fw-bold rounded-pill border-0 d-flex align-items-center gap-2"
          style={{
            fontSize: "14px",
            padding: "11px 24px",
            background: darkMode ? dark.subCard : COLORS.bg,
            color: darkMode ? dark.text : COLORS.navy,
          }}
          onClick={() => navigate("/quiz-results")}
        >
          Back to results
        </button>

        <button
          className="fw-bold rounded-pill border-0 d-flex align-items-center gap-2"
          style={{
            fontSize: "14px",
            padding: "11px 24px",
            background: COLORS.navy,
            color: COLORS.white,
          }}
          onClick={() => navigate("/mycourses")}
        >
          Back to my courses
          <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}

export default QuizReview;