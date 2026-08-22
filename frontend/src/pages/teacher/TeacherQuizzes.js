import React, { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import TeacherSidebar from "../../components/Teacher/TeacherSidebar";
import TeacherTopNavbar from "../../components/Teacher/TeacherTopNavbar";
import EditQuizModal from "./EditQuiz";
import {
  Eye,
  Clock,
  QuestionCircleFill,
  ClipboardCheck,
  Journals,
  Pencil,
  Trash,
  XLg,
  Plus,
  Calendar3,
} from "react-bootstrap-icons";

import API from "../../services/api";
import { isALBatch, formatGradeLabel, formatClassLabel } from "../../utils/classLevels";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single headline stat and the "Create quiz"
// action. Navy is used as a real second accent (filled badges/buttons),
// not just body text. No bootstrap contextual colors (primary/success/
// purple/info/danger) and no black anywhere.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function QuizManagement() {
  const navigate = useNavigate();

  const [quizzes, setQuizzes] = useState([]);
  const [selectedGrade, setSelectedGrade] = useState("");
  const [selectedClassType, setSelectedClassType] = useState(null);
  const [teacher, setTeacher] = useState(null);

  const [showCreateModal, setShowCreateModal] = useState(false);

  // The Dashboard's "Create quiz" quick action lands here with this flag so
  // the popup opens straight away, instead of the teacher having to find the
  // button again after being redirected.
  const location = useLocation();
  useEffect(() => {
    if (location.state?.openCreate) setShowCreateModal(true);
  }, [location.state]);
  const [editingQuizId, setEditingQuizId] = useState(null);
  const [quizMeta, setQuizMeta] = useState({
    title: "",
    duration: "",
    dueDate: "",
  });

  useEffect(() => {
    fetchTeacher();
  }, []);

  const fetchTeacher = async () => {
    try {
      const email = localStorage.getItem("email");

      if (!email) {
        console.error("Teacher email is missing");
        return;
      }

      const res = await API.get(`/teachers/email/${email}`);
      const teacherData = res.data;

      console.log("Teacher data:", teacherData);
      console.log("Correct teacher ID:", teacherData._id);

      setTeacher(teacherData);
      await fetchQuizzes(teacherData._id);
    } catch (err) {
      console.error(
        "Failed to fetch teacher:",
        err.response?.data || err.message
      );
    }
  };

  const fetchQuizzes = async (teacherId) => {
    try {
      if (!teacherId) {
        console.error("Teacher ID is missing");
        return;
      }

      console.log("Fetching quizzes for teacher:", teacherId);

      const res = await API.get(`/quizzes/teacher/${teacherId}`);
      console.log("Teacher quizzes:", res.data);

      setQuizzes(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(
        "Failed to fetch quizzes:",
        err.response?.data || err.message
      );
      setQuizzes([]);
    }
  };

  const handleDelete = async (id) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this quiz?"
    );
    if (!confirmDelete) return;

    try {
      await API.delete(`/quizzes/${id}`);
      alert("Quiz deleted successfully");
      await fetchQuizzes(teacher?._id);
    } catch (err) {
      console.log(err);
      alert("Delete failed");
    }
  };

  const handleGradeSelect = (grade, classType = null) => {
    setSelectedGrade(grade);
    setSelectedClassType(classType);
  };

  // formatGradeLabel handles the A/L-batch case AND collapses values that are
  // already stored as "Grade 10" (or even "Grade Grade 10"), which is what
  // produced the doubled "Grade Grade" labels in the UI.
  const selectedGradeLabel = formatGradeLabel(selectedGrade);
  const selectedGradeDisplay = selectedClassType
    ? `${selectedGradeLabel} – ${selectedClassType}`
    : selectedGradeLabel;

  const filteredQuizzes = quizzes.filter((quiz) => {
    if (!selectedGrade) return false;
    const gradeMatches =
      quiz.grade === selectedGrade || quiz.grade === `Grade ${selectedGrade}`;
    return gradeMatches && (quiz.classType || null) === (selectedClassType || null);
  });

  const handleMetaChange = (e) => {
    setQuizMeta({ ...quizMeta, [e.target.name]: e.target.value });
  };

  // Every class this teacher teaches, as one flat list for the popup's
  // picker: O/L grades from grades[], plus one entry per A/L batch and class
  // type. Same two sources the grade chips above are built from.
  const classOptions = [
    ...(teacher?.grades || []).map((g) => ({
      value: `${g}|`,
      label: formatGradeLabel(g),
    })),
    ...(teacher?.alBatches || []).flatMap((b) =>
      (b.classTypes || []).map((ct) => ({
        value: `${b.batchYear} A/L Batch|${ct}`,
        label: `${b.batchYear} A/L Batch – ${ct}`,
      }))
    ),
  ];

  const handleContinueToBuilder = () => {
    // A quiz with no grade is saved but matches no student, so this is
    // required rather than merely defaulted.
    if (!selectedGrade) {
      alert("Please choose the class this quiz is for.");
      return;
    }

    if (!quizMeta.title || !quizMeta.duration || !quizMeta.dueDate) {
      alert("Please fill in all fields");
      return;
    }

    navigate("/teacher/create-quiz", {
      state: {
        teacherId: teacher._id,
        teacherName: teacher.name,
        subject: teacher.subject,
        grade: selectedGrade,
        classType: selectedClassType,
        title: quizMeta.title,
        duration: quizMeta.duration,
        dueDate: quizMeta.dueDate,
      },
    });

    setQuizMeta({ title: "", duration: "", dueDate: "" });
    setShowCreateModal(false);
  };

  // ---- theme tokens (derived only from navy / orange / white / bg) ----
  const t = {
    page: COLORS.bg,
    surface: COLORS.white,
    surfaceSoft: COLORS.bg,
    border: "rgba(0,24,69,0.10)",
    text: COLORS.navy,
    textMuted: "rgba(0,24,69,0.55)",
    textFaint: "rgba(0,24,69,0.35)",
  };

  const primaryBtn = {
    background: COLORS.primary,
    color: COLORS.white,
    border: "none",
    boxShadow: "0 6px 16px rgba(255,146,4,0.30)",
  };

  const navyBtn = {
    background: COLORS.navy,
    color: COLORS.white,
    border: "none",
  };

  const ghostBtn = {
    background: t.surfaceSoft,
    color: t.text,
    border: `1px solid ${t.border}`,
  };

  const statCards = [
    {
      label: "Total quizzes",
      value: filteredQuizzes.length,
      icon: Journals,
      highlight: true,
    },
    {
      label: "Active quizzes",
      value: filteredQuizzes.filter((q) => q.status === "Active").length,
      icon: ClipboardCheck,
    },
    {
      label: "Expired quizzes",
      value: filteredQuizzes.filter((q) => q.status === "Expired").length,
      icon: Clock,
    },
    {
      label: "Total questions",
      value: filteredQuizzes.reduce(
        (total, quiz) => total + (quiz.questions?.length || 0),
        0
      ),
      icon: QuestionCircleFill,
    },
  ];

  return (
    <div className="container-fluid p-0" style={{ background: t.page, minHeight: "100vh" }}>
      <div className="row g-0">
        {/* SIDEBAR */}
        <div className="col-auto">
          <TeacherSidebar />
        </div>

        {/* Main */}
        <div className="col">
          <TeacherTopNavbar
            title="Quiz management"
          />

          <div className="p-4">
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
                        background: card.highlight
                          ? "rgba(255,255,255,0.20)"
                          : t.surfaceSoft,
                      }}
                    >
                      <card.icon
                        size={16}
                        color={card.highlight ? COLORS.white : COLORS.navy}
                      />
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
                      style={{
                        fontSize: "22px",
                        color: card.highlight ? COLORS.white : t.text,
                      }}
                    >
                      {card.value}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* ================= GRADE FILTERS ================= */}
            <div className="mb-3 d-flex flex-wrap gap-2">
              {teacher?.grades?.length > 0 &&
                teacher.grades.map((grade) => {
                  const active = selectedGrade === grade && !selectedClassType;
                  return (
                    <button
                      key={grade}
                      className="btn rounded-pill px-4 fw-bold border-0"
                      style={{
                        fontSize: "13px",
                        padding: "8px 20px",
                        ...(active ? primaryBtn : ghostBtn),
                      }}
                      onClick={() => handleGradeSelect(grade)}
                    >
                      {formatGradeLabel(grade)}
                    </button>
                  );
                })}
              {teacher?.alBatches?.length > 0 &&
                teacher.alBatches.map((batch) =>
                  (batch.classTypes || []).map((classType) => {
                    const grade = `${batch.batchYear} A/L Batch`;
                    const active = selectedGrade === grade && selectedClassType === classType;
                    return (
                      <button
                        key={`${grade}-${classType}`}
                        className="btn rounded-pill px-4 fw-bold border-0"
                        style={{
                          fontSize: "13px",
                          padding: "8px 20px",
                          ...(active ? primaryBtn : ghostBtn),
                        }}
                        onClick={() => handleGradeSelect(grade, classType)}
                      >
                        {grade} – {classType}
                      </button>
                    );
                  })
                )}
              {!(teacher?.grades?.length > 0) && !(teacher?.alBatches?.length > 0) && (
                <div
                  className="rounded-4 px-4 py-3 w-100"
                  style={{ background: t.surfaceSoft, color: t.textMuted, fontSize: "13px" }}
                >
                  No grades have been assigned to your profile yet.
                </div>
              )}
            </div>

            {/* ================= GRADE ACTION BAR ================= */}
            <div
              className="rounded-4 p-4 mb-4"
              style={{ background: t.surface, border: `1px solid ${t.border}` }}
            >
              {selectedGrade ? (
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                  <div>
                    <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                      Grade: {selectedGradeDisplay}
                    </h6>
                    <small style={{ color: t.textMuted }}>
                      Create or manage quizzes for this grade.
                    </small>
                  </div>
                  <button
                    className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                    style={{ ...primaryBtn, fontSize: "13px", padding: "10px 22px" }}
                    onClick={() => setShowCreateModal(true)}
                  >
                    <Plus size={15} />
                    Create quiz
                  </button>
                </div>
              ) : (
                <div style={{ color: t.textMuted, fontSize: "13px" }}>
                  Select a grade above to create or manage quizzes.
                </div>
              )}
            </div>

            {/* ================= QUIZ LIST ================= */}
            {filteredQuizzes.map((quiz) => {
              const isExpired = quiz.status === "Expired";
              return (
                <div
                  key={quiz._id}
                  className="rounded-4 p-4 mb-3"
                  style={{ background: t.surface, border: `1px solid ${t.border}` }}
                >
                  <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                    <div>
                      <div className="d-flex align-items-center gap-2 mb-1 flex-wrap">
                        <h5 className="fw-bold mb-0" style={{ color: t.text }}>
                          {quiz.title}
                        </h5>
                        <span
                          className="rounded-pill px-3 py-1 fw-bold"
                          style={{
                            background: isExpired ? t.surfaceSoft : COLORS.navy,
                            color: isExpired ? t.textFaint : COLORS.white,
                            fontSize: "10.5px",
                          }}
                        >
                          {quiz.status}
                        </span>
                        <span
                          className="rounded-pill px-3 py-1 fw-bold"
                          style={{ background: t.surfaceSoft, color: t.textMuted, fontSize: "10.5px" }}
                        >
                          {formatClassLabel(quiz.grade, quiz.classType)}
                        </span>
                      </div>
                      <div style={{ fontSize: "13px", color: t.textMuted }}>
                        Subject &middot; {quiz.subject}
                      </div>
                    </div>
                  </div>

                  {isExpired && (
                    <div
                      className="rounded-4 px-3 py-2 mb-3"
                      style={{
                        background: t.surfaceSoft,
                        color: t.textMuted,
                        fontSize: "12.5px",
                      }}
                    >
                      This quiz has expired. Students can no longer attempt it.
                    </div>
                  )}

                  {/* Quick facts */}
                  <div className="d-flex flex-wrap gap-3 mb-3" style={{ fontSize: "12.5px", color: t.textMuted }}>
                    <span className="d-flex align-items-center gap-1">
                      <QuestionCircleFill size={13} />
                      {quiz.questions?.length || 0} questions
                    </span>
                    <span className="d-flex align-items-center gap-1">
                      <Clock size={13} />
                      {quiz.duration || 0} minutes
                    </span>
                    <span className="d-flex align-items-center gap-1">
                      <Calendar3 size={13} />
                      Due {quiz.dueDate?.split("T")[0] || "-"}
                    </span>
                  </div>

                  {/* Performance mini stats — only shown once the quiz actually has attempts */}
                  {quiz.attemptsCount > 0 ? (
                    <div
                      className="rounded-4 p-3 mb-3 row g-2 text-center"
                      style={{ background: t.surfaceSoft }}
                    >
                      {[
                        { label: "Attempts", value: quiz.attemptsCount },
                        { label: "Average", value: `${quiz.averageScore ?? "--"}%` },
                        { label: "Highest", value: `${quiz.highestScore ?? "--"}%` },
                        { label: "Lowest", value: `${quiz.lowestScore ?? "--"}%` },
                      ].map((s, i) => (
                        <div className="col-6 col-md-3" key={i}>
                          <div style={{ fontSize: "10.5px", color: t.textFaint }} className="mb-1">
                            {s.label}
                          </div>
                          <div className="fw-bold" style={{ fontSize: "15px", color: t.text }}>
                            {s.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div
                      className="rounded-4 px-3 py-2 mb-3"
                      style={{ background: t.surfaceSoft, color: t.textFaint, fontSize: "12px" }}
                    >
                      No attempts yet — stats will show up once students take this quiz.
                    </div>
                  )}

                  {/* Actions */}
                  <div className="d-flex flex-wrap gap-2">
                    <button
                      className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                      style={{ ...navyBtn, fontSize: "12.5px", padding: "9px 18px" }}
                      onClick={() => navigate(`/teacher/view-quiz/${quiz._id}`)}
                    >
                      <Eye size={14} />
                      View quiz
                    </button>

                    <button
                      className="btn rounded-pill fw-bold border-0"
                      style={{ ...navyBtn, fontSize: "12.5px", padding: "9px 18px" }}
                      onClick={() => navigate(`/teacher/submissions/${quiz._id}`)}
                    >
                      Submissions
                    </button>

                    <button
                      className="btn rounded-pill fw-bold d-flex align-items-center gap-2"
                      style={{ ...ghostBtn, fontSize: "12.5px", padding: "9px 18px" }}
                      disabled={isExpired}
                      onClick={() => setEditingQuizId(quiz._id)}
                    >
                      <Pencil size={13} />
                      {isExpired ? "Expired" : "Edit"}
                    </button>

                    <button
                      className="btn rounded-pill fw-bold d-flex align-items-center gap-2"
                      style={{ ...ghostBtn, fontSize: "12.5px", padding: "9px 18px" }}
                      onClick={() => handleDelete(quiz._id)}
                    >
                      <Trash size={13} />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ================= CREATE QUIZ MODAL ================= */}
      {showCreateModal && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowCreateModal(false);
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1050,
            background: "rgba(0,24,69,0.35)",
            backdropFilter: "blur(2px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            className="rounded-4"
            style={{
              background: COLORS.white,
              width: "100%",
              maxWidth: "480px",
              boxShadow: "0 20px 50px rgba(0,24,69,0.25)",
              overflow: "hidden",
            }}
          >
            <div
              className="d-flex justify-content-between align-items-center px-4 py-3"
              style={{ borderBottom: `1px solid ${t.border}` }}
            >
              <div>
                <h6 className="fw-bold mb-0" style={{ color: t.text }}>
                  Create quiz
                </h6>
                <small style={{ color: t.textMuted }}>
                  {selectedGrade ? `${selectedGradeDisplay} · ` : ""}{teacher?.subject}
                </small>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="d-flex align-items-center justify-content-center border-0"
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "50%",
                  background: t.surfaceSoft,
                  color: t.text,
                }}
              >
                <XLg size={14} />
              </button>
            </div>

            <div className="p-4">
              {/* Class picker.
                  The grade used to come only from the chips on the page
                  behind this popup, so opening it from the Dashboard quick
                  action (where no chip has been clicked) produced a quiz with
                  an EMPTY grade — "Grade :" blank on the builder, and a saved
                  quiz no student's grade filter could ever match. Choosing the
                  class here makes the popup self-contained for both entry
                  points. */}
              <div className="mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                  Class
                </label>
                <select
                  className="form-select rounded-pill"
                  value={`${selectedGrade}|${selectedClassType || ""}`}
                  onChange={(e) => {
                    const [g, ct] = e.target.value.split("|");
                    handleGradeSelect(g, ct || null);
                  }}
                  style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` }}
                >
                  <option value="|">Select a class…</option>
                  {classOptions.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>

              <div className="mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                  Quiz title
                </label>
                <input
                  type="text"
                  className="form-control rounded-pill"
                  name="title"
                  value={quizMeta.title}
                  onChange={handleMetaChange}
                  placeholder="e.g. Algebra Basics"
                  style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` }}
                />
              </div>

              <div className="row g-3 mb-4">
                <div className="col-6">
                  <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                    Duration (minutes)
                  </label>
                  <input
                    type="number"
                    className="form-control rounded-pill"
                    name="duration"
                    value={quizMeta.duration}
                    onChange={handleMetaChange}
                    placeholder="20"
                    style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` }}
                  />
                </div>
                <div className="col-6">
                  <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                    Due date
                  </label>
                  <input
                    type="date"
                    className="form-control rounded-pill"
                    name="dueDate"
                    value={quizMeta.dueDate}
                    onChange={handleMetaChange}
                    style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` }}
                  />
                </div>
              </div>

              <div className="d-flex gap-2">
                <button
                  className="btn rounded-pill fw-bold border-0 flex-grow-1"
                  style={primaryBtn}
                  onClick={handleContinueToBuilder}
                >
                  Continue to questions
                </button>
                <button
                  className="btn rounded-pill fw-bold flex-grow-1"
                  style={ghostBtn}
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <EditQuizModal
        show={!!editingQuizId}
        quizId={editingQuizId}
        onClose={() => setEditingQuizId(null)}
        onUpdated={() => {
          setEditingQuizId(null);
          fetchQuizzes(teacher?._id);
        }}
      />
    </div>
  );
}

export default QuizManagement;