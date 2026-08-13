import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import API from "../../services/api";
import {
  ArrowLeft,
  BookHalf,
  MortarboardFill,
  Clock,
  CheckCircleFill,
  QuestionCircleFill,
} from "react-bootstrap-icons";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the question-number badge. Navy is the second
// accent (correct-answer highlight, meta chips), not just body text.
// No bootstrap green (#d4edda) and no black.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function TeacherViewQuiz() {
  const navigate = useNavigate();
  const { id } = useParams();

  const [quiz, setQuiz] = useState(null);

  useEffect(() => {
    fetchQuiz();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchQuiz = async () => {
    try {
      const res = await API.get(`/quizzes/${id}`);
      setQuiz(res.data);
    } catch (err) {
      console.log(err);
    }
  };

  const t = {
    page: COLORS.bg,
    surface: COLORS.white,
    surfaceSoft: COLORS.bg,
    border: "rgba(0,24,69,0.10)",
    text: COLORS.navy,
    textMuted: "rgba(0,24,69,0.55)",
    textFaint: "rgba(0,24,69,0.35)",
  };

  if (!quiz) {
    return (
      <div
        className="d-flex align-items-center justify-content-center"
        style={{ minHeight: "100vh", background: t.page }}
      >
        <div style={{ color: t.textMuted, fontSize: "14px" }}>Loading quiz...</div>
      </div>
    );
  }

  const metaChips = [
    { icon: BookHalf, label: "Subject", value: quiz.subject },
    { icon: MortarboardFill, label: "Grade", value: quiz.grade },
    { icon: Clock, label: "Duration", value: `${quiz.duration} minutes` },
  ];

  return (
    <div className="container-fluid py-4" style={{ background: t.page, minHeight: "100vh" }}>
      <div className="container" style={{ maxWidth: "820px" }}>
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

        {/* ================= QUIZ HEADER ================= */}
        <div
          className="rounded-4 p-4 mb-4"
          style={{ background: t.surface, border: `1px solid ${t.border}` }}
        >
          <div
            style={{
              fontSize: "11px",
              fontWeight: 700,
              letterSpacing: "2px",
              color: COLORS.primary,
            }}
            className="mb-1"
          >
            QUIZ OVERVIEW
          </div>
          <h2 className="fw-bold mb-3" style={{ color: t.text }}>
            {quiz.title}
          </h2>

          <div className="d-flex flex-wrap gap-2">
            {metaChips.map((chip, i) => (
              <div
                key={i}
                className="d-flex align-items-center gap-2 rounded-pill px-3 py-2"
                style={{ background: t.surfaceSoft }}
              >
                <chip.icon size={14} color={COLORS.navy} />
                <span style={{ fontSize: "12.5px", color: t.textMuted }}>
                  {chip.label}:
                </span>
                <span className="fw-bold" style={{ fontSize: "12.5px", color: t.text }}>
                  {chip.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* ================= QUESTIONS ================= */}
        {(quiz.questions || []).map((question, index) => {
          const options = [
            { letter: "A", value: question.optionA },
            { letter: "B", value: question.optionB },
            { letter: "C", value: question.optionC },
            { letter: "D", value: question.optionD },
          ];

          return (
            <div
              key={index}
              className="rounded-4 p-4 mb-3"
              style={{ background: t.surface, border: `1px solid ${t.border}` }}
            >
              <div className="d-flex align-items-center gap-2 mb-3">
                <div
                  className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                  style={{
                    width: "28px",
                    height: "28px",
                    background: COLORS.primary,
                    color: COLORS.white,
                    fontSize: "12px",
                    fontWeight: 700,
                  }}
                >
                  {index + 1}
                </div>
                <h6 className="fw-bold mb-0" style={{ color: t.text, fontSize: "13px" }}>
                  Question {index + 1}
                </h6>
              </div>

              <p className="fw-bold mb-3" style={{ color: t.text, fontSize: "15px" }}>
                {question.question}
              </p>

              <div className="d-flex flex-column gap-2 mb-3">
                {options.map((opt) => (
                  <div
                    key={opt.letter}
                    className="d-flex align-items-center gap-2 rounded-4 px-3 py-2"
                    style={{ background: t.surfaceSoft }}
                  >
                    <span
                      className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                      style={{
                        width: "22px",
                        height: "22px",
                        background: t.surface,
                        border: `1px solid ${t.border}`,
                        fontSize: "11px",
                        fontWeight: 700,
                        color: t.text,
                      }}
                    >
                      {opt.letter}
                    </span>
                    <span style={{ fontSize: "13.5px", color: t.text }}>{opt.value}</span>
                  </div>
                ))}
              </div>

              <div
                className="d-flex align-items-center gap-2 rounded-4 px-3 py-3"
                style={{ background: COLORS.navy }}
              >
                <CheckCircleFill size={16} color={COLORS.white} />
                <span style={{ fontSize: "12.5px", color: "rgba(255,255,255,0.75)" }}>
                  Correct answer:
                </span>
                <span className="fw-bold" style={{ fontSize: "13.5px", color: COLORS.white }}>
                  {question.correctAnswer}
                </span>
              </div>
            </div>
          );
        })}

        {(!quiz.questions || quiz.questions.length === 0) && (
          <div
            className="rounded-4 text-center py-5"
            style={{ background: t.surface, border: `1px solid ${t.border}`, color: t.textFaint }}
          >
            <QuestionCircleFill size={22} className="mb-2" />
            <div style={{ fontSize: "13px" }}>This quiz has no questions yet.</div>
          </div>
        )}
      </div>
    </div>
  );
}

export default TeacherViewQuiz;