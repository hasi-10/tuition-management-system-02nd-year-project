import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { ClockHistory, CheckCircleFill, HourglassSplit, ArrowRight } from "react-bootstrap-icons";

import API from "../services/api";

const COLORS = {
  primary: "#FF9204",
  primaryDark: "#E67E00",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
  success: "#10b981",
  danger: "#ef4444",
  slate: "#5b6478",
};

const DARK = {
  page: "#0d1117",
  card: "#161b22",
  subCard: "#1f2733",
  border: "#2c333d",
  text: "#ffffff",
  textMuted: "#a9b2bd",
};

const OPTION_LETTERS = ["A", "B", "C", "D"];

function QuizQuestions() {
  const navigate = useNavigate();
  const location = useLocation();
  const [darkMode, setDarkMode] = useState(false);

  const quizData = location.state;
  const questions = quizData?.questions || [];

  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState((quizData?.duration || 30) * 60);
  const [submitting, setSubmitting] = useState(false);
  const [showTimeUp, setShowTimeUp] = useState(false);
  const autoSubmitTimer = useRef(null);
  const submitTriggeredRef = useRef(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setShowTimeUp(true);
          autoSubmitTimer.current = setTimeout(() => {
            submitTriggeredRef.current = true;
            handleSubmitQuiz(true);
          }, 4000);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      clearInterval(timer);
      clearTimeout(autoSubmitTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goToResultsNow = () => {
    if (submitTriggeredRef.current) return;
    submitTriggeredRef.current = true;
    clearTimeout(autoSubmitTimer.current);
    handleSubmitQuiz(true);
  };

  if (!quizData || !questions.length) {
    return (
      <div
        className="d-flex flex-column align-items-center justify-content-center text-center"
        style={{ minHeight: "100vh", background: COLORS.bg, padding: 24 }}
      >
        <h3 className="fw-bold" style={{ color: COLORS.navy }}>
          No quiz data found
        </h3>
        <p style={{ color: COLORS.slate }}>This quiz couldn't be loaded. Please start it again from your courses.</p>
        <button
          className="fw-bold rounded-pill border-0 mt-2"
          style={{ background: COLORS.primary, color: COLORS.white, padding: "10px 28px" }}
          onClick={() => navigate("/mycourses")}
        >
          Back to Courses
        </button>
      </div>
    );
  }

  const totalDuration = (quizData.duration || 30) * 60;
  const timeRatio = timeLeft / totalDuration;
  const timerColor = timeRatio < 0.15 ? COLORS.danger : timeRatio < 0.4 ? COLORS.primary : COLORS.success;

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const progress = ((currentQuestion + 1) / questions.length) * 100;
  const answeredCount = Object.keys(answers).length;
  const question = questions[currentQuestion];

  async function handleSubmitQuiz(isAutoSubmit = false) {
    try {
      const check = await API.get(
        `/submissions/check/${quizData._id}/${localStorage.getItem("userId")}`
      );

      if (check.data.attempted && !isAutoSubmit) {
        alert("You already attempted this quiz");
        navigate("/mycourses");
        return;
      }

      if (!isAutoSubmit && answeredCount === 0) {
        alert("Please answer at least one question.");
        return;
      }

      if (!isAutoSubmit) {
        const confirmed = window.confirm(
          answeredCount < questions.length
            ? `You've answered ${answeredCount} of ${questions.length} questions. Submit anyway?`
            : "Submit your answers? You won't be able to change them after this."
        );
        if (!confirmed) return;
      }

      setSubmitting(true);

      let score = 0;
      questions.forEach((item, index) => {
        if (answers[index] === item.correctAnswer) score++;
      });

      const quizId = quizData._id || quizData.id;
      if (!quizId) {
        alert("Quiz ID missing");
        setSubmitting(false);
        return;
      }

      // Login only stores email/userId/role/token — the student's display
      // name has to be looked up, not read from localStorage.
      const email = localStorage.getItem("email");
      const profileRes = await API.get(`/auth/profile/${email}`);
      const studentName = profileRes.data?.data?.name || "";

      // How long the student actually spent — totalDuration/timeLeft are
      // both in seconds (defined above from quizData.duration and the
      // live countdown), formatted the same mm:ss way the on-screen timer
      // already displays. Persisted on the submission (not just passed to
      // the post-submit screen) so it's still available whenever this
      // attempt is reviewed later from the Quiz Results page.
      const elapsedSeconds = Math.max(0, totalDuration - timeLeft);
      const timeTaken = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, "0")}:${String(elapsedSeconds % 60).padStart(2, "0")}`;

      await API.post("/submissions", {
        quizId,
        studentId: localStorage.getItem("userId"),
        studentEmail: email,
        studentName,
        teacherId: quizData.teacherId,
        subject: quizData.subject,
        grade: quizData.grade,
        answers: questions.map((q, index) => ({
          question: q.question,
          selectedAnswer: answers[index] || "",
          correctAnswer: q.correctAnswer,
        })),
        score,
        timeTaken,
      });

      const reviewQuestions = questions.map((item, index) => ({
        question: item.question,
        userAnswer: answers[index] || "Not Answered",
        correctAnswer: item.correctAnswer,
      }));

      navigate("/quiz-results", {
        state: {
          score,
          total: questions.length,
          correct: score,
          wrong: questions.length - score,
          subject: quizData.subject,
          questions: reviewQuestions,
          timeTaken,
        },
      });
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Something went wrong while submitting.");
      setSubmitting(false);
    }
  }

  const handleLeave = () => {
    if (window.confirm("Leave the quiz? Your progress won't be saved.")) {
      navigate("/mycourses");
    }
  };

  return (
    <div style={{ background: darkMode ? DARK.page : COLORS.bg, minHeight: "100vh" }}>
      {/* BODY */}
      <div className="container py-4 py-md-5" style={{ maxWidth: "900px" }}>
        {/* Title + Timer */}
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
          <div style={{ minWidth: 0 }}>
            <div
              className="fw-bold"
              style={{ color: COLORS.primary, fontSize: "12px", letterSpacing: "1.5px" }}
            >
              {quizData.subject?.toUpperCase()} · {quizData.grade}
            </div>
            <div
              className="fw-bold text-truncate"
              style={{ color: darkMode ? DARK.text : COLORS.navy, fontSize: "20px" }}
            >
              {quizData.title}
            </div>
          </div>

          <div
            className="px-4 py-2 rounded-pill d-flex align-items-center"
            style={{
              background: darkMode ? DARK.subCard : `${timerColor}18`,
              transition: "background 0.3s ease",
            }}
          >
            <ClockHistory className="me-2" color={timerColor} size={16} />
            <span
              className="fw-bold"
              style={{ color: timerColor, fontVariantNumeric: "tabular-nums" }}
            >
              {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
            </span>
          </div>
        </div>

        {/* Progress */}
        <div className="d-flex justify-content-between align-items-center mb-2">
          <span
            className="fw-bold"
            style={{ fontSize: "13px", color: darkMode ? DARK.textMuted : COLORS.slate }}
          >
            Question {currentQuestion + 1} of {questions.length}
          </span>
          <span style={{ fontSize: "13px", color: darkMode ? DARK.textMuted : COLORS.slate }}>
            {answeredCount}/{questions.length} answered
          </span>
        </div>
        <div
          className="mb-4"
          style={{
            height: "8px",
            borderRadius: "20px",
            background: darkMode ? DARK.subCard : "#e7edf5",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              width: `${progress}%`,
              height: "100%",
              borderRadius: "20px",
              background: `linear-gradient(90deg, ${COLORS.primary}, ${COLORS.primaryDark})`,
              transition: "width 0.3s ease",
            }}
          />
        </div>

        {/* QUESTION CARD */}
        <div
          className="rounded-4 p-4 p-md-5 mb-4"
          style={{
            background: darkMode ? DARK.card : COLORS.white,
            border: `1px solid ${darkMode ? DARK.border : "rgba(0,24,69,0.06)"}`,
            boxShadow: darkMode ? "none" : "0 10px 30px rgba(0,24,69,0.08)",
          }}
        >
          <h5
            className="fw-bold mb-4"
            style={{ color: darkMode ? DARK.text : COLORS.navy, fontSize: "20px", lineHeight: 1.5 }}
          >
            {question.question}
          </h5>

          <div className="d-flex flex-column gap-2">
            {[question.optionA, question.optionB, question.optionC, question.optionD].map(
              (option, index) => {
                const selected = answers[currentQuestion] === option;
                return (
                  <label
                    key={index}
                    className="og-quiz-option d-flex align-items-center p-3 rounded-4"
                    style={{
                      cursor: "pointer",
                      border: `2px solid ${
                        selected ? COLORS.primary : darkMode ? DARK.border : "#e7edf5"
                      }`,
                      background: selected
                        ? darkMode
                          ? "rgba(255,146,4,0.12)"
                          : "rgba(255,146,4,0.08)"
                        : darkMode
                        ? DARK.subCard
                        : COLORS.white,
                      transition: "border-color 0.2s ease, background 0.2s ease",
                    }}
                  >
                    <input
                      type="radio"
                      name={`question-${currentQuestion}`}
                      className="d-none"
                      checked={selected}
                      onChange={() => setAnswers({ ...answers, [currentQuestion]: option })}
                    />
                    <span
                      className="d-flex align-items-center justify-content-center fw-bold flex-shrink-0 me-3"
                      style={{
                        width: "30px",
                        height: "30px",
                        borderRadius: "50%",
                        fontSize: "13px",
                        background: selected ? COLORS.primary : darkMode ? DARK.border : COLORS.bg,
                        color: selected ? COLORS.white : darkMode ? DARK.textMuted : COLORS.slate,
                      }}
                    >
                      {OPTION_LETTERS[index]}
                    </span>
                    <span
                      className="flex-grow-1"
                      style={{
                        fontSize: "15.5px",
                        fontWeight: 500,
                        color: darkMode ? DARK.text : "#1c2733",
                      }}
                    >
                      {option}
                    </span>
                    {selected && <CheckCircleFill size={18} color={COLORS.primary} />}
                  </label>
                );
              }
            )}
          </div>
        </div>

        {/* NAV BUTTONS */}
        <div className="d-flex justify-content-between align-items-center mb-3">
          <button
            className="og-quiz-nav-btn fw-bold rounded-pill border-0 px-4"
            style={{
              background: darkMode ? DARK.subCard : COLORS.bg,
              color: darkMode ? DARK.text : COLORS.navy,
              padding: "11px 24px",
              visibility: currentQuestion > 0 ? "visible" : "hidden",
            }}
            onClick={() => setCurrentQuestion(currentQuestion - 1)}
          >
            ← Previous
          </button>

          {currentQuestion < questions.length - 1 ? (
            <button
              className="og-quiz-nav-btn fw-bold rounded-pill border-0"
              disabled={!answers[currentQuestion]}
              style={{
                background: COLORS.primary,
                color: COLORS.white,
                padding: "11px 32px",
                opacity: !answers[currentQuestion] ? 0.5 : 1,
                boxShadow: !answers[currentQuestion] ? "none" : "0 6px 16px rgba(255,146,4,0.35)",
              }}
              onClick={() => setCurrentQuestion(currentQuestion + 1)}
            >
              Next →
            </button>
          ) : (
            <button
              className="og-quiz-nav-btn fw-bold rounded-pill border-0"
              disabled={submitting}
              style={{
                background: COLORS.success,
                color: COLORS.white,
                padding: "11px 32px",
                opacity: submitting ? 0.7 : 1,
                boxShadow: "0 6px 16px rgba(16,185,129,0.35)",
              }}
              onClick={() => handleSubmitQuiz(false)}
            >
              {submitting ? "Submitting..." : "Submit Quiz"}
            </button>
          )}
        </div>

        {/* Question jump dots */}
        <div className="d-flex flex-wrap gap-2 justify-content-center mb-4">
          {questions.map((_, i) => {
            const isCurrent = i === currentQuestion;
            const isAnswered = answers[i] !== undefined;
            return (
              <button
                key={i}
                onClick={() => setCurrentQuestion(i)}
                className="border-0 fw-bold"
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "10px",
                  fontSize: "12px",
                  background: isCurrent
                    ? COLORS.primary
                    : isAnswered
                    ? darkMode
                      ? "rgba(16,185,129,0.2)"
                      : "rgba(16,185,129,0.12)"
                    : darkMode
                    ? DARK.subCard
                    : COLORS.bg,
                  color: isCurrent
                    ? COLORS.white
                    : isAnswered
                    ? COLORS.success
                    : darkMode
                    ? DARK.textMuted
                    : COLORS.slate,
                }}
              >
                {i + 1}
              </button>
            );
          })}
        </div>

        <div className="d-flex justify-content-center">
          <button
            className="fw-bold border-0"
            style={{
              fontSize: "13.5px",
              padding: "8px 4px",
              background: "transparent",
              color: darkMode ? DARK.textMuted : COLORS.slate,
            }}
            onClick={handleLeave}
          >
            ← Leave quiz
          </button>
        </div>
      </div>

      {showTimeUp && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1060,
            background: "rgba(0, 24, 69, 0.55)",
            backdropFilter: "blur(3px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            className="rounded-4 text-center og-timeup-modal"
            style={{
              background: darkMode ? DARK.card : COLORS.white,
              width: "100%",
              maxWidth: "380px",
              padding: "36px 28px",
              boxShadow: "0 24px 60px rgba(0,24,69,0.3)",
              animation: "timeUpPop 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
            }}
          >
            <div
              className="d-inline-flex align-items-center justify-content-center rounded-circle mb-3"
              style={{
                width: "64px",
                height: "64px",
                background: "rgba(239,68,68,0.12)",
              }}
            >
              <HourglassSplit size={30} color={COLORS.danger} />
            </div>
            <h4 className="fw-bold mb-2" style={{ color: darkMode ? DARK.text : COLORS.navy }}>
              Time's up!
            </h4>
            <p className="mb-4" style={{ color: darkMode ? DARK.textMuted : COLORS.slate, fontSize: "14px" }}>
              {submitting ? "Submitting your answers..." : "Your answers will be submitted automatically."}
            </p>
            <button
              className="w-100 fw-bold rounded-pill border-0 d-flex align-items-center justify-content-center gap-2"
              disabled={submitting}
              style={{
                background: COLORS.primary,
                color: COLORS.white,
                padding: "12px 24px",
                fontSize: "15px",
                opacity: submitting ? 0.7 : 1,
                boxShadow: submitting ? "none" : "0 6px 16px rgba(255,146,4,0.35)",
              }}
              onClick={goToResultsNow}
            >
              {submitting ? "Submitting..." : "View My Results"}
              {!submitting && <ArrowRight size={15} />}
            </button>
          </div>
        </div>
      )}

      <style>{`
        .og-quiz-option:hover { border-color: ${COLORS.primary} !important; }
        .og-quiz-nav-btn:not(:disabled):hover { transform: translateY(-1px); }
        .og-quiz-nav-btn { transition: transform 0.15s ease, opacity 0.15s ease; }
        @keyframes timeUpPop {
          from { opacity: 0; transform: scale(0.9) translateY(8px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
    </div>
  );
}

export default QuizQuestions;
