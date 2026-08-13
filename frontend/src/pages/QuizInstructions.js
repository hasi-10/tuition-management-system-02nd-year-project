import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  ClipboardCheck,
  Clock,
  Award,
  HourglassSplit,
  SlashCircle,
  Window,
  XLg,
  Book,
  Mortarboard,
  CalendarEvent,
  ArrowRight,
} from "react-bootstrap-icons";

// Brand palette
const COLORS = {
  primary: "#FF9204", // orange
  primarySoft: "rgba(255, 146, 4, 0.12)",
  navy: "#001845", // secondary 1
  bg: "#F8FAFC", // secondary 2
  white: "#FFFFFF", // secondary 3
  slate: "#5b6478",
};

/**
 * QuizInstructionsModal
 *
 * Popup version of the old QuizInstructions page. Render this once near the
 * top of a screen (e.g. MyCourses) and control it with `show` / `onClose`.
 *
 * Usage:
 *   const [quizData, setQuizData] = useState(null);
 *   ...
 *   <div onClick={() => setQuizData(quiz)}>Quiz card</div>
 *   <QuizInstructionsModal
 *     show={!!quizData}
 *     quizData={quizData}
 *     onClose={() => setQuizData(null)}
 *   />
 */
function QuizInstructionsModal({ show, quizData, onClose, onContinue }) {
  const navigate = useNavigate();
  const [visible, setVisible] = useState(show);

  // mount/unmount with a tiny delay so the fade/scale transition can play
  useEffect(() => {
    if (show) setVisible(true);
  }, [show]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    if (show) document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [show, onClose]);

  if (!show || !quizData) return null;

  const totalQuestions = quizData.questions?.length ?? "-";
  const totalMarks =
    typeof quizData.questions?.length === "number"
      ? quizData.questions.length
      : "-";

  const STATS = [
    {
      icon: <ClipboardCheck size={20} color={COLORS.primary} />,
      value: totalQuestions,
      label: "Questions",
    },
    {
      icon: <Clock size={20} color={COLORS.primary} />,
      value: quizData.duration,
      label: "Minutes",
    },
    {
      icon: <Award size={20} color={COLORS.primary} />,
      value: totalMarks,
      label: "Total marks",
    },
  ];

  const META = [
    { icon: <Book size={13} />, label: quizData.subject },
    { icon: <Mortarboard size={13} />, label: quizData.grade },
    { icon: <CalendarEvent size={13} />, label: quizData.dueDate?.split("T")[0] ?? "-" },
  ];

  const RULES = [
    {
      icon: <HourglassSplit size={16} color={COLORS.primary} />,
      label: "The quiz will auto-submit the moment your time runs out.",
    },
    {
      icon: <SlashCircle size={16} color={COLORS.primary} />,
      label: "Don't refresh the page — your progress may be lost.",
    },
    {
      icon: <Window size={16} color={COLORS.primary} />,
      label: "Stay on this tab — switching away may be flagged.",
    },
  ];

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1050,
        background: "rgba(0, 24, 69, 0.45)",
        backdropFilter: "blur(3px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="rounded-4 og-quiz-modal"
        style={{
          background: COLORS.white,
          width: "100%",
          maxWidth: "560px",
          maxHeight: "90vh",
          overflowY: "auto",
          boxShadow: "0 24px 60px rgba(0,24,69,0.28)",
          animation: "quizModalPop 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
        }}
      >
        {/* Header */}
        <div
          className="position-relative px-4 pt-4 pb-4"
          style={{
            background: `linear-gradient(135deg, ${COLORS.navy} 0%, #002563 100%)`,
            borderRadius: "1rem 1rem 0 0",
          }}
        >
          <button
            onClick={onClose}
            aria-label="Close"
            className="og-quiz-close d-flex align-items-center justify-content-center border-0 position-absolute"
            style={{
              top: "16px",
              right: "16px",
              width: "34px",
              height: "34px",
              borderRadius: "50%",
              background: "rgba(255,255,255,0.12)",
              color: COLORS.white,
            }}
          >
            <XLg size={14} />
          </button>

          <div
            className="fw-bold mb-1"
            style={{
              color: COLORS.primary,
              fontSize: "12px",
              letterSpacing: "2px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <span
              style={{
                width: 16,
                height: 2,
                background: COLORS.primary,
                display: "inline-block",
              }}
            />
            QUIZ INSTRUCTIONS
          </div>
          <div
            className="fw-bold mb-3"
            style={{ color: COLORS.white, fontSize: "24px", paddingRight: "40px" }}
          >
            {quizData.title}
          </div>

          {/* Meta chips */}
          <div className="d-flex flex-wrap gap-2">
            {META.map((m, i) => (
              <span
                key={i}
                className="d-flex align-items-center gap-1"
                style={{
                  background: "rgba(255,255,255,0.1)",
                  color: "rgba(255,255,255,0.85)",
                  fontSize: "12px",
                  fontWeight: 600,
                  padding: "5px 12px",
                  borderRadius: "20px",
                }}
              >
                {m.icon}
                {m.label}
              </span>
            ))}
          </div>
        </div>

        {/* Stats */}
        <div className="px-4 pt-4">
          <div className="row g-2">
            {STATS.map((s, i) => (
              <div className="col-4" key={i}>
                <div
                  className="text-center rounded-4 py-3"
                  style={{ background: COLORS.bg }}
                >
                  <div className="d-flex justify-content-center mb-1">{s.icon}</div>
                  <div
                    className="fw-bold"
                    style={{ color: COLORS.navy, fontSize: "20px", lineHeight: 1 }}
                  >
                    {s.value}
                  </div>
                  <div
                    style={{
                      color: COLORS.slate,
                      fontSize: "11px",
                      fontWeight: 600,
                      textTransform: "uppercase",
                      letterSpacing: "0.4px",
                      marginTop: "4px",
                    }}
                  >
                    {s.label}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Rules */}
        <div className="px-4 pt-4 pb-4">
          <div
            className="fw-bold mb-2"
            style={{
              color: COLORS.navy,
              fontSize: "13px",
              textTransform: "uppercase",
              letterSpacing: "0.6px",
            }}
          >
            Before you begin
          </div>
          <div className="d-flex flex-column gap-2">
            {RULES.map((row, i) => (
              <div
                key={i}
                className="d-flex align-items-center rounded-3 p-2"
                style={{ background: COLORS.bg }}
              >
                <div
                  className="d-flex justify-content-center align-items-center flex-shrink-0"
                  style={{
                    width: "34px",
                    height: "34px",
                    borderRadius: "10px",
                    background: COLORS.primarySoft,
                  }}
                >
                  {row.icon}
                </div>
                <div
                  className="ms-3"
                  style={{ fontSize: "13.5px", fontWeight: 500, color: "#1c2733" }}
                >
                  {row.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div
          className="d-flex justify-content-end gap-2 px-4 py-3"
          style={{ borderTop: `1px solid ${COLORS.bg}` }}
        >
          <button
            onClick={onClose}
            className="og-quiz-btn fw-bold rounded-pill border-0"
            style={{
              fontSize: "14px",
              padding: "10px 24px",
              background: COLORS.bg,
              color: COLORS.navy,
            }}
          >
            Cancel
          </button>
          <button
            onClick={() =>
              onContinue ? onContinue() : navigate("/quiz-start", { state: quizData })
            }
            className="og-quiz-btn og-quiz-start fw-bold rounded-pill border-0 d-flex align-items-center gap-2"
            style={{
              fontSize: "14px",
              padding: "10px 26px",
              background: COLORS.primary,
              color: COLORS.white,
              boxShadow: "0 6px 16px rgba(255,146,4,0.35)",
            }}
          >
            I Understand, Start <ArrowRight size={15} />
          </button>
        </div>
      </div>

      <style>{`
        @keyframes quizModalPop {
          from { opacity: 0; transform: scale(0.94) translateY(8px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        .og-quiz-close { transition: background 0.15s ease; }
        .og-quiz-close:hover { background: rgba(255,255,255,0.22) !important; }
        .og-quiz-btn { transition: transform 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease; }
        .og-quiz-btn:hover { transform: translateY(-1px); opacity: 0.92; }
        .og-quiz-start:hover { box-shadow: 0 8px 20px rgba(255,146,4,0.45); }
        .og-quiz-modal::-webkit-scrollbar { width: 8px; }
        .og-quiz-modal::-webkit-scrollbar-thumb { background: rgba(0,24,69,0.15); border-radius: 8px; }
      `}</style>
    </div>
  );
}

export default QuizInstructionsModal;
