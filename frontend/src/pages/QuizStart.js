import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  PlayFill,
  Clock,
  BookHalf,
  MortarboardFill,
  CheckCircleFill,
  ArrowLeft,
  XLg,
} from "react-bootstrap-icons";
import API from "../services/api";

// Brand palette
const COLORS = {
  primary: "#FF9204", // orange
  navy: "#001845", // secondary 1
  bg: "#F8FAFC", // secondary 2
  white: "#FFFFFF", // secondary 3
  slate: "#5b6478",
};

/**
 * QuizStartModal
 *
 * Popup version of the old QuizStart page. Meant to be opened right after
 * QuizInstructionsModal's "I Understand, Start" step.
 *
 * Usage:
 *   <QuizStartModal
 *     show={quizStep === "start"}
 *     quizData={quizData}
 *     onBack={() => setQuizStep("instructions")}
 *     onClose={() => setQuizStep(null)}
 *   />
 */
function QuizStartModal({ show, quizData, onClose, onBack }) {
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    if (show) document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [show, onClose]);

  useEffect(() => {
    if (!show || !quizData?._id) return;

    const checkAttempt = async () => {
      try {
        const res = await API.get(
          `/submissions/check/${quizData._id}/${localStorage.getItem("userId")}`
        );
        if (res.data.attempted) {
          alert("You already attempted this quiz");
          onClose?.();
        }
      } catch (error) {
        console.log(error);
      }
    };

    checkAttempt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, quizData?._id]);

  if (!show || !quizData) return null;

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
        className="rounded-4 og-quizstart-modal"
        style={{
          background: COLORS.white,
          width: "100%",
          maxWidth: "560px",
          maxHeight: "90vh",
          overflowY: "auto",
          boxShadow: "0 24px 60px rgba(0,24,69,0.28)",
          animation: "quizStartPop 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
        }}
      >
        {/* Header */}
        <div
          className="position-relative px-4 pt-4 pb-4 text-center"
          style={{
            background: `linear-gradient(135deg, ${COLORS.navy} 0%, #002563 100%)`,
            borderRadius: "1rem 1rem 0 0",
          }}
        >
          <button
            onClick={onClose}
            aria-label="Close"
            className="og-quizstart-close d-flex align-items-center justify-content-center border-0 position-absolute"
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
            className="fw-bold mb-2"
            style={{
              color: COLORS.primary,
              fontSize: "12px",
              letterSpacing: "2px",
            }}
          >
            ASSESSMENT
          </div>
          <div className="fw-bold" style={{ color: COLORS.white, fontSize: "22px" }}>
            {quizData.title}
          </div>
          <div style={{ color: "rgba(255,255,255,0.7)", fontSize: "13.5px", marginTop: "4px" }}>
            Ready to start your online assessment
          </div>
        </div>

        {/* Duration */}
        <div className="px-4 pt-4 d-flex justify-content-center">
          <div
            className="rounded-4 text-center py-3 px-5 d-flex flex-column align-items-center"
            style={{ background: COLORS.bg, minWidth: "200px" }}
          >
            <div
              className="d-flex align-items-center justify-content-center rounded-circle mb-2"
              style={{ width: "36px", height: "36px", background: "#FFE9CC" }}
            >
              <Clock size={16} color={COLORS.primary} />
            </div>
            <h6
              className="fw-bold mb-1"
              style={{ letterSpacing: "1.5px", fontSize: "11px", color: COLORS.slate }}
            >
              TIME DURATION
            </h6>
            <h1 className="fw-bold mb-0" style={{ color: COLORS.navy, fontSize: "38px" }}>
              {quizData.duration}
            </h1>
            <h6 className="mb-0" style={{ color: COLORS.slate, fontSize: "13px" }}>
              Minutes
            </h6>
          </div>
        </div>

        <p className="fw-bold text-center mt-3 mb-0" style={{ color: COLORS.navy, fontSize: "14px" }}>
          Total Questions : {quizData.questions?.length ?? "-"}
        </p>

        {/* Subject / Grade / Status */}
        <div className="px-4 pt-3">
          <div className="rounded-4 p-4" style={{ background: COLORS.bg }}>
            <div className="row text-center g-3">
              <div className="col-4">
                <BookHalf size={18} color={COLORS.primary} className="mb-2" />
                <h6
                  className="fw-bold mb-1"
                  style={{ fontSize: "10.5px", letterSpacing: "1px", color: COLORS.slate }}
                >
                  SUBJECT
                </h6>
                <div className="fw-bold" style={{ color: COLORS.navy, fontSize: "13.5px" }}>
                  {quizData.subject}
                </div>
              </div>

              <div className="col-4">
                <MortarboardFill size={18} color={COLORS.primary} className="mb-2" />
                <h6
                  className="fw-bold mb-1"
                  style={{ fontSize: "10.5px", letterSpacing: "1px", color: COLORS.slate }}
                >
                  GRADE
                </h6>
                <div className="fw-bold" style={{ color: COLORS.navy, fontSize: "13.5px" }}>
                  {quizData.grade}
                </div>
              </div>

              <div className="col-4">
                <CheckCircleFill size={18} color="#1a9c5c" className="mb-2" />
                <h6
                  className="fw-bold mb-1"
                  style={{ fontSize: "10.5px", letterSpacing: "1px", color: COLORS.slate }}
                >
                  STATUS
                </h6>
                <span
                  className="badge rounded-pill px-3 py-2"
                  style={{
                    background: "#E4F7EC",
                    color: "#1a9c5c",
                    fontSize: "11.5px",
                    fontWeight: 600,
                  }}
                >
                  Ready
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Buttons */}
        <div className="px-4 pt-4 pb-2 d-flex flex-column flex-sm-row justify-content-center gap-3">
          <button
            className="og-quizstart-btn og-quizstart-primary fw-bold rounded-pill border-0 d-flex align-items-center justify-content-center gap-2"
            style={{
              background: COLORS.primary,
              color: COLORS.white,
              fontSize: "15.5px",
              padding: "12px 36px",
              boxShadow: "0 6px 16px rgba(255,146,4,0.35)",
            }}
            onClick={() => navigate("/quiz-questions", { state: quizData })}
          >
            <PlayFill size={17} />
            Start Quiz
          </button>

          <button
            className="og-quizstart-btn fw-bold rounded-pill border-0"
            style={{
              fontSize: "15.5px",
              padding: "12px 36px",
              background: COLORS.bg,
              color: COLORS.navy,
            }}
            onClick={onClose}
          >
            Cancel
          </button>
        </div>

        {/* Back */}
        <div className="d-flex justify-content-center pb-4">
          <button
            className="og-quizstart-back fw-bold border-0 d-flex align-items-center gap-2"
            style={{
              fontSize: "13.5px",
              padding: "8px 4px",
              background: "transparent",
              color: COLORS.slate,
            }}
            onClick={onBack ?? onClose}
          >
            <ArrowLeft size={13} />
            Back
          </button>
        </div>
      </div>

      <style>{`
        @keyframes quizStartPop {
          from { opacity: 0; transform: scale(0.94) translateY(8px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        .og-quizstart-close { transition: background 0.15s ease; }
        .og-quizstart-close:hover { background: rgba(255,255,255,0.22) !important; }
        .og-quizstart-btn { transition: transform 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease; }
        .og-quizstart-btn:hover { transform: translateY(-1px); opacity: 0.92; }
        .og-quizstart-primary:hover { box-shadow: 0 8px 20px rgba(255,146,4,0.45); }
        .og-quizstart-back:hover { color: ${COLORS.navy} !important; }
        .og-quizstart-modal::-webkit-scrollbar { width: 8px; }
        .og-quizstart-modal::-webkit-scrollbar-thumb { background: rgba(0,24,69,0.15); border-radius: 8px; }
      `}</style>
    </div>
  );
}

export default QuizStartModal;
