import React, { useEffect, useState } from "react";
import {
  XLg,
  Pencil,
  BookHalf,
  Mortarboard,
  Clock,
  Calendar3,
  CheckCircleFill,
} from "react-bootstrap-icons";
import API from "../../services/api";
import GradeFilterSelect from "../../components/GradeFilterSelect";
import { isALBatch } from "../../utils/classLevels";

// Brand palette — matches TeacherQuizzes.js
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

const EMPTY_QUIZ = { title: "", subject: "", grade: "", classType: null, duration: "", dueDate: "" };

/**
 * EditQuizModal
 *
 * Popup version of the old EditQuiz page. Fetches the quiz by id whenever
 * it's opened, and reports back via onUpdated so the caller can refresh.
 *
 * Usage:
 *   <EditQuizModal
 *     show={!!editingQuizId}
 *     quizId={editingQuizId}
 *     onClose={() => setEditingQuizId(null)}
 *     onUpdated={() => { setEditingQuizId(null); fetchQuizzes(teacher?._id); }}
 *   />
 */
function EditQuizModal({ show, quizId, onClose, onUpdated }) {
  const [quiz, setQuiz] = useState(EMPTY_QUIZ);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!show || !quizId) return;

    setLoading(true);
    API.get(`/quizzes/${quizId}`)
      .then((res) => {
        setQuiz({
          title: res.data.title || "",
          subject: res.data.subject || "",
          grade: res.data.grade || "",
          classType: res.data.classType || null,
          duration: res.data.duration || "",
          dueDate: res.data.dueDate?.split("T")[0] || "",
        });
      })
      .catch((err) => console.log(err))
      .finally(() => setLoading(false));
  }, [show, quizId]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    if (show) document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [show, onClose]);

  if (!show) return null;

  const handleChange = (e) => {
    setQuiz({ ...quiz, [e.target.name]: e.target.value });
  };

  const handleUpdate = async () => {
    if (!quiz.title || !quiz.subject || !quiz.grade || !quiz.duration || !quiz.dueDate) {
      alert("Please fill in all fields");
      return;
    }
    if (isALBatch(quiz.grade) && !quiz.classType) {
      alert("Please select a class type");
      return;
    }

    setSaving(true);
    try {
      await API.put(`/quizzes/${quizId}`, quiz);
      onUpdated ? onUpdated() : onClose?.();
    } catch (err) {
      console.log(err);
      alert("Update failed");
      setSaving(false);
    }
  };

  const fields = [
    { name: "title", label: "Quiz title", icon: Pencil, placeholder: "e.g. Algebra Basics" },
    { name: "subject", label: "Subject", icon: BookHalf, placeholder: "e.g. Mathematics" },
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
        className="rounded-4 og-editquiz-modal"
        style={{
          background: COLORS.white,
          width: "100%",
          maxWidth: "480px",
          maxHeight: "90vh",
          overflowY: "auto",
          boxShadow: "0 24px 60px rgba(0,24,69,0.28)",
          animation: "editQuizPop 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
        }}
      >
        {/* Header */}
        <div
          className="position-relative px-4 py-4"
          style={{
            background: `linear-gradient(135deg, ${COLORS.navy} 0%, #002563 100%)`,
            borderRadius: "1rem 1rem 0 0",
          }}
        >
          <button
            onClick={onClose}
            aria-label="Close"
            className="og-editquiz-close d-flex align-items-center justify-content-center border-0 position-absolute"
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
            style={{ color: COLORS.primary, fontSize: "12px", letterSpacing: "2px" }}
          >
            EDIT QUIZ
          </div>
          <div className="fw-bold" style={{ color: COLORS.white, fontSize: "20px" }}>
            {quiz.title || "Untitled quiz"}
          </div>
        </div>

        {/* Body */}
        <div className="p-4">
          {loading ? (
            <div className="text-center py-4" style={{ color: COLORS.navy, fontSize: "14px" }}>
              Loading quiz details...
            </div>
          ) : (
            <>
              {fields.map((f) => (
                <div className="mb-3" key={f.name}>
                  <label
                    className="fw-bold mb-2 d-flex align-items-center gap-2"
                    style={{ fontSize: "13px", color: COLORS.navy }}
                  >
                    <f.icon size={13} color={COLORS.primary} />
                    {f.label}
                  </label>
                  <input
                    className="form-control rounded-pill"
                    name={f.name}
                    placeholder={f.placeholder}
                    value={quiz[f.name]}
                    onChange={handleChange}
                    style={{ background: COLORS.bg, color: COLORS.navy, border: "1px solid rgba(0,24,69,0.10)" }}
                  />
                </div>
              ))}

              <div className="mb-3">
                <label
                  className="fw-bold mb-2 d-flex align-items-center gap-2"
                  style={{ fontSize: "13px", color: COLORS.navy }}
                >
                  <Mortarboard size={13} color={COLORS.primary} />
                  Grade
                </label>
                <GradeFilterSelect
                  value={quiz.grade}
                  onChange={(g) => setQuiz({ ...quiz, grade: g, classType: "" })}
                  classType={quiz.classType}
                  onClassTypeChange={(c) => setQuiz({ ...quiz, classType: c })}
                  format="label"
                  placeholder="Select grade"
                  className="form-select rounded-pill mb-2"
                  style={{ background: COLORS.bg, color: COLORS.navy, border: "1px solid rgba(0,24,69,0.10)" }}
                />
              </div>

              <div className="row g-3 mb-4">
                <div className="col-6">
                  <label
                    className="fw-bold mb-2 d-flex align-items-center gap-2"
                    style={{ fontSize: "13px", color: COLORS.navy }}
                  >
                    <Clock size={13} color={COLORS.primary} />
                    Duration (min)
                  </label>
                  <input
                    type="number"
                    className="form-control rounded-pill"
                    name="duration"
                    placeholder="20"
                    value={quiz.duration}
                    onChange={handleChange}
                    style={{ background: COLORS.bg, color: COLORS.navy, border: "1px solid rgba(0,24,69,0.10)" }}
                  />
                </div>
                <div className="col-6">
                  <label
                    className="fw-bold mb-2 d-flex align-items-center gap-2"
                    style={{ fontSize: "13px", color: COLORS.navy }}
                  >
                    <Calendar3 size={13} color={COLORS.primary} />
                    Due date
                  </label>
                  <input
                    type="date"
                    className="form-control rounded-pill"
                    name="dueDate"
                    value={quiz.dueDate}
                    onChange={handleChange}
                    style={{ background: COLORS.bg, color: COLORS.navy, border: "1px solid rgba(0,24,69,0.10)" }}
                  />
                </div>
              </div>

              <div className="d-flex gap-2">
                <button
                  className="og-editquiz-btn fw-bold rounded-pill border-0 flex-grow-1 d-flex align-items-center justify-content-center gap-2"
                  disabled={saving}
                  style={{
                    background: COLORS.primary,
                    color: COLORS.white,
                    padding: "12px 0",
                    fontSize: "14px",
                    opacity: saving ? 0.7 : 1,
                    boxShadow: saving ? "none" : "0 6px 16px rgba(255,146,4,0.35)",
                  }}
                  onClick={handleUpdate}
                >
                  {saving ? (
                    "Saving..."
                  ) : (
                    <>
                      <CheckCircleFill size={14} />
                      Save changes
                    </>
                  )}
                </button>
                <button
                  className="og-editquiz-btn fw-bold rounded-pill border-0 flex-grow-1"
                  disabled={saving}
                  style={{ background: COLORS.bg, color: COLORS.navy, padding: "12px 0", fontSize: "14px" }}
                  onClick={onClose}
                >
                  Cancel
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <style>{`
        @keyframes editQuizPop {
          from { opacity: 0; transform: scale(0.94) translateY(8px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        .og-editquiz-close { transition: background 0.15s ease; }
        .og-editquiz-close:hover { background: rgba(255,255,255,0.22) !important; }
        .og-editquiz-btn { transition: transform 0.15s ease, opacity 0.15s ease; }
        .og-editquiz-btn:not(:disabled):hover { transform: translateY(-1px); }
        .og-editquiz-modal::-webkit-scrollbar { width: 8px; }
        .og-editquiz-modal::-webkit-scrollbar-thumb { background: rgba(0,24,69,0.15); border-radius: 8px; }
      `}</style>
    </div>
  );
}

export default EditQuizModal;
