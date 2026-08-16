import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import API from "../../services/api";

import {
  Plus,
  Trash,
  MortarboardFill,
  PatchQuestionFill,
} from "react-bootstrap-icons";

// Same brand palette/tokens as every other Admin page built this session
// (AdminAssessments.js, AdminUploadRecording.js) — this page reuses the
// EXACT same quiz-creation fields/logic/API as the Teacher's
// CreateQuiz.js (frontend/src/pages/teacher/CreateQuiz.js); only the
// chrome (Admin sidebar/navbar) and the class-selection step (a course
// picker, since Admin has no personal "my grades" like a Teacher does)
// are different.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

const emptyQuestion = { question: "", optionA: "", optionB: "", optionC: "", optionD: "", correctAnswer: "" };

function AdminCreateQuiz() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);

  const [courses, setCourses] = useState([]);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [courseId, setCourseId] = useState("");

  const [quizData, setQuizData] = useState({ title: "", duration: "", dueDate: "" });
  const [questions, setQuestions] = useState([{ ...emptyQuestion }]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  useEffect(() => {
    loadCourses();
  }, []);

  const loadCourses = async () => {
    setLoadingCourses(true);
    try {
      const res = await API.get("/courses");
      setCourses(res.data || []);
    } catch (err) {
      console.log(err);
      setCourses([]);
    } finally {
      setLoadingCourses(false);
    }
  };

  const course = courses.find((c) => c._id === courseId) || null;

  const addQuestion = () => setQuestions([...questions, { ...emptyQuestion }]);
  const removeQuestion = (index) => setQuestions(questions.filter((_, i) => i !== index));
  const handleQuestionChange = (index, field, value) => {
    const updated = [...questions];
    updated[index][field] = value;
    setQuestions(updated);
  };

  const backToQuizzes = () => navigate("/adminquizzes");

  const handleSaveQuiz = async () => {
    if (!course) {
      alert("Please select a course/class for this quiz.");
      return;
    }
    if (!quizData.title.trim() || !quizData.duration || !quizData.dueDate) {
      alert("Please fill in the quiz title, duration and due date.");
      return;
    }
    const incompleteQuestion = questions.find(
      (q) => !q.question.trim() || !q.optionA.trim() || !q.optionB.trim() || !q.optionC.trim() || !q.optionD.trim() || !q.correctAnswer.trim()
    );
    if (incompleteQuestion) {
      alert("Please fill in every question, all four options, and the correct answer.");
      return;
    }

    setSaving(true);
    try {
      const adminEmail = localStorage.getItem("email") || "Admin";
      // Same payload shape CreateQuiz.js already posts to /quizzes — the
      // course determines teacherId/teacherName/subject/grade/classType
      // (an Admin has no course of their own), plus createdBy so this
      // quiz is recorded as Admin-created without ever pretending the
      // Admin is a Teacher.
      const quiz = {
        title: quizData.title,
        teacherId: course.teacherId,
        teacherName: course.teacherName,
        subject: course.subject,
        grade: course.grade,
        classType: course.classType || null,
        duration: Number(quizData.duration),
        dueDate: quizData.dueDate,
        questions,
        status: "Active",
        // No userId here — the logged-in Admin session's localStorage
        // "userId" isn't always a real Mongo ObjectId (e.g. a fixed
        // "temp-admin" placeholder for the env/hardcoded admin login,
        // which has no real User document to reference), and
        // createdBy.userId would fail Mongoose's ObjectId cast. Mirrors
        // AdminAssessments.js's own createdBy, which never sends userId
        // for admin-created records for the exact same reason.
        createdBy: {
          role: "admin",
          name: adminEmail,
        },
      };

      await API.post("/quizzes", quiz);
      alert("Quiz created successfully!");
      backToQuizzes();
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Failed to create quiz.");
    } finally {
      setSaving(false);
    }
  };

  // ---- theme tokens ----
  const t = {
    page: darkMode ? "#050d22" : COLORS.bg,
    surface: darkMode ? "#0b1b3d" : COLORS.white,
    surfaceSoft: darkMode ? "#0f2249" : "#F6F8FC",
    border: darkMode ? "rgba(255,255,255,0.10)" : "rgba(0,24,69,0.09)",
    text: darkMode ? "#eef3ff" : "#0e1729",
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "rgba(0,24,69,0.38)",
  };
  const fieldStyle = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };
  const primaryBtn = { background: COLORS.primary, color: COLORS.white, border: "none", boxShadow: "0 8px 18px rgba(255,146,4,0.3)" };
  const ghostBtn = { background: t.surface, color: t.textMuted, border: `1px solid ${t.border}` };

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />

        <div className="col" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar title="Create Quiz" subtitle="Create a quiz for any teacher's class" />

          {/* Uses the full available width — the previous maxWidth: 900 left
              most of the page empty on a normal admin screen. */}
          <div className="container-fluid p-4">
            <div className="d-flex align-items-center gap-2 mb-4">
              <PatchQuestionFill size={20} color={COLORS.primary} />
              <div>
                <h4 className="fw-bold mb-0" style={{ color: t.text }}>Create quiz</h4>
                <small style={{ color: t.textMuted }}>Available to both Teacher and Admin — stored in the same quiz collection.</small>
              </div>
            </div>

            {/* ================= COURSE / CLASS SELECTION ================= */}
            <div className="rounded-4 p-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <label className="fw-bold mb-2 d-block" style={{ fontSize: 13, color: t.text }}>Course / Class</label>
              {loadingCourses ? (
                <div style={{ color: t.textFaint, fontSize: 13 }}>Loading courses…</div>
              ) : courses.length === 0 ? (
                <div className="rounded-3" style={{ background: t.surfaceSoft, color: t.textFaint, fontSize: 13, padding: "14px 16px" }}>
                  No active courses exist yet.
                </div>
              ) : (
                <select
                  className="form-select rounded-pill"
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  style={fieldStyle}
                >
                  <option value="">Select a course…</option>
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.subject} — {c.grade}{c.classType ? ` (${c.classType})` : ""} · {c.teacherName}
                    </option>
                  ))}
                </select>
              )}

              {course && (
                <div className="rounded-4 mt-3 p-3 d-flex flex-wrap gap-3" style={{ background: t.surfaceSoft, fontSize: 12.5 }}>
                  <span className="d-flex align-items-center gap-1" style={{ color: t.textMuted }}>
                    <MortarboardFill size={12} /> {course.grade}{course.classType ? ` – ${course.classType}` : ""}
                  </span>
                  <span style={{ color: t.textMuted }}>Subject: <strong style={{ color: t.text }}>{course.subject}</strong></span>
                  <span style={{ color: t.textMuted }}>Teacher: <strong style={{ color: t.text }}>{course.teacherName}</strong></span>
                </div>
              )}
            </div>

            {/* ================= QUIZ DETAILS ================= */}
            <div className="rounded-4 p-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              <h6 className="fw-bold mb-3" style={{ color: t.text }}>Quiz details</h6>
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="fw-bold mb-2 d-block" style={{ fontSize: 13, color: t.text }}>Quiz title</label>
                  <input
                    type="text"
                    className="form-control rounded-pill"
                    placeholder="e.g. Algebra Basics"
                    value={quizData.title}
                    onChange={(e) => setQuizData({ ...quizData, title: e.target.value })}
                    style={fieldStyle}
                  />
                </div>
                <div className="col-md-3">
                  <label className="fw-bold mb-2 d-block" style={{ fontSize: 13, color: t.text }}>Duration (minutes)</label>
                  <input
                    type="number"
                    min="1"
                    className="form-control rounded-pill"
                    placeholder="45"
                    value={quizData.duration}
                    onChange={(e) => setQuizData({ ...quizData, duration: e.target.value })}
                    style={fieldStyle}
                  />
                </div>
                <div className="col-md-3">
                  <label className="fw-bold mb-2 d-block" style={{ fontSize: 13, color: t.text }}>Due date</label>
                  <input
                    type="date"
                    className="form-control rounded-pill"
                    value={quizData.dueDate}
                    onChange={(e) => setQuizData({ ...quizData, dueDate: e.target.value })}
                    style={fieldStyle}
                  />
                </div>
              </div>
            </div>

            {/* ================= QUESTIONS ================= */}
            {questions.map((q, index) => (
              <div key={index} className="rounded-4 p-4 mb-3" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h6 className="fw-bold mb-0" style={{ color: t.text }}>Question {index + 1}</h6>
                  {questions.length > 1 && (
                    <button
                      title="Remove question"
                      className="btn btn-sm rounded-pill border-0"
                      style={{ background: "#ef44441f", color: "#ef4444", width: 32, height: 32 }}
                      onClick={() => removeQuestion(index)}
                    >
                      <Trash size={12} />
                    </button>
                  )}
                </div>

                <div className="mb-3">
                  <label className="fw-bold mb-2 d-block" style={{ fontSize: 13, color: t.text }}>Question</label>
                  <textarea
                    className="form-control rounded-4"
                    rows="2"
                    placeholder="Enter question"
                    value={q.question}
                    onChange={(e) => handleQuestionChange(index, "question", e.target.value)}
                    style={fieldStyle}
                  />
                </div>

                <div className="row g-3 mb-3">
                  {["optionA", "optionB", "optionC", "optionD"].map((field, i) => (
                    <div className="col-md-6" key={field}>
                      <label className="mb-2 d-block" style={{ fontSize: 12.5, color: t.textMuted }}>Option {String.fromCharCode(65 + i)}</label>
                      <input
                        type="text"
                        className="form-control rounded-pill"
                        value={q[field]}
                        onChange={(e) => handleQuestionChange(index, field, e.target.value)}
                        style={fieldStyle}
                      />
                    </div>
                  ))}
                </div>

                <div>
                  <label className="fw-bold mb-2 d-block" style={{ fontSize: 13, color: t.text }}>Correct answer</label>
                  <input
                    type="text"
                    className="form-control rounded-pill"
                    placeholder="Must exactly match one of the options above"
                    value={q.correctAnswer}
                    onChange={(e) => handleQuestionChange(index, "correctAnswer", e.target.value)}
                    style={fieldStyle}
                  />
                </div>
              </div>
            ))}

            <div className="text-center mb-4">
              <button
                className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2 mx-auto"
                style={{ ...primaryBtn, padding: "10px 24px" }}
                onClick={addQuestion}
              >
                <Plus size={15} /> Add another question
              </button>
            </div>

            <div className="d-flex justify-content-center gap-2 pb-5">
              <button
                className="btn rounded-pill fw-bold border-0"
                style={{ ...primaryBtn, padding: "12px 40px" }}
                onClick={handleSaveQuiz}
                disabled={saving}
              >
                {saving ? "Saving…" : "Save quiz"}
              </button>
              <button
                className="btn rounded-pill fw-bold"
                style={{ ...ghostBtn, padding: "12px 40px" }}
                onClick={backToQuizzes}
                disabled={saving}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminCreateQuiz;
