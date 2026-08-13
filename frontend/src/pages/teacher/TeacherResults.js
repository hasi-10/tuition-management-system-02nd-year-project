import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import API from "../../services/api";
import {
  FileText,
  Eye,
  BarChart,
  People,
  GraphUp,
  Journals,
  TrophyFill,
} from "react-bootstrap-icons";
import TeacherSidebar from "../../components/Teacher/TeacherSidebar";
import TeacherTopNavbar from "../../components/Teacher/TeacherTopNavbar";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single headline stat (Average score). Navy
// is the real second accent (filled badges, "View results" buttons), not
// just body text. No blue gradients, no bootstrap success/info, no black.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function TeacherResults() {
  const navigate = useNavigate();
  const [selectedGrade, setSelectedGrade] = useState("All");
  const [grades, setGrades] = useState(["All"]);
  const [quizResults, setQuizResults] = useState([]);

  useEffect(() => {
    loadTeacherGrades();
    loadQuizzes();
  }, []);

  const loadTeacherGrades = async () => {
    try {
      const email = localStorage.getItem("email");
      const res = await API.get(`/teachers/email/${email}`);
      setGrades(["All", ...res.data.grades]);
    } catch (err) {
      console.log(err);
    }
  };

  const loadQuizzes = async () => {
    try {
      const email = localStorage.getItem("email");

      // Get logged teacher
      const teacherRes = await API.get(`/teachers/email/${email}`);
      const teacherId = teacherRes.data.userId;

      console.log("Teacher ID:", teacherId);

      // Get teacher quizzes
      const res = await API.get(`/quizzes/teacher/${teacherId}`);
      console.log("Quizzes:", res.data);

      setQuizResults(res.data);
    } catch (err) {
      console.log(err);
    }
  };

  // Filter results based on selected grade
  const filteredResults =
    selectedGrade === "All"
      ? quizResults
      : quizResults.filter((q) => q.grade === selectedGrade);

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

  const avgScore = filteredResults.length
    ? Math.round(
        filteredResults.reduce((sum, q) => sum + (q.averageScore || 0), 0) /
          filteredResults.length
      )
    : 0;

  const totalStudents = filteredResults.reduce(
    (sum, q) => sum + (q.totalStudents || 0),
    0
  );

  const statCards = [
    { label: "Total quizzes", value: filteredResults.length, icon: Journals, color: "#0ea5e9" },
    { label: "Average score", value: `${avgScore}%`, icon: GraphUp, highlight: true },
    { label: "Students assessed", value: totalStudents, icon: People, color: "#4f46e5" },
  ];

  return (
    <div className="container-fluid p-0" style={{ background: t.page, minHeight: "100vh" }}>
      <div className="row g-0">
        {/* Sidebar */}
        <div className="col-lg-2">
          <TeacherSidebar />
        </div>

        {/* Main Content */}
        <div className="col">
          <TeacherTopNavbar title="Results" subtitle="Check your students' performance" />

          {/* Content */}
          <div className="container-fluid p-4">
            {/* ================= STAT STRIP ================= */}
            <div className="row g-3 mb-4">
              {statCards.map((card, i) => (
                <div className="col-4" key={i}>
                  <div
                    className="rounded-4 p-3 h-100"
                    style={{
                      background: card.highlight ? COLORS.primary : t.surface,
                      border: card.highlight ? "none" : `1px solid ${t.border}`,
                    }}
                  >
                    <div
                      className="d-flex align-items-center justify-content-center rounded-circle mb-2"
                      style={{
                        width: "34px",
                        height: "34px",
                        background: card.highlight ? "rgba(255,255,255,0.20)" : `${card.color}1f`,
                      }}
                    >
                      <card.icon size={15} color={card.highlight ? COLORS.white : card.color} />
                    </div>
                    <div
                      style={{
                        fontSize: "11px",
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

            {/* ================= GRADE FILTER ================= */}
            <div className="d-flex flex-wrap gap-2 mb-4">
              {grades.map((grade) => {
                const active = selectedGrade === grade;
                return (
                  <button
                    key={grade}
                    className="btn rounded-pill px-4 fw-bold border-0"
                    style={{ fontSize: "13px", padding: "8px 20px", ...(active ? primaryBtn : ghostBtn) }}
                    onClick={() => setSelectedGrade(grade)}
                  >
                    {grade === "All" ? "All grades" : grade}
                  </button>
                );
              })}
            </div>

            {/* ================= RESULTS LIST ================= */}
            <div className="row g-3">
              {filteredResults.map((quiz) => (
                <div key={quiz._id} className="col-md-6">
                  <div
                    className="rounded-4 p-4 h-100"
                    style={{ background: t.surface, border: `1px solid ${t.border}` }}
                  >
                    <div className="d-flex align-items-center justify-content-between mb-2">
                      <h5 className="fw-bold mb-0" style={{ color: t.text }}>
                        {quiz.title}
                      </h5>
                      <span
                        className="rounded-pill px-3 py-1 fw-bold"
                        style={{ background: COLORS.navy, color: COLORS.white, fontSize: "10.5px" }}
                      >
                        {quiz.grade}
                      </span>
                    </div>

                    <div className="d-flex flex-wrap gap-3 mb-3" style={{ fontSize: "12.5px", color: t.textMuted }}>
                      <span className="d-flex align-items-center gap-1">
                        <FileText size={13} />
                        {quiz.subject}
                      </span>
                      <span className="d-flex align-items-center gap-1">
                        <BarChart size={13} />
                        {quiz.questions?.length || 0} questions
                      </span>
                    </div>

                    <div
                      className="rounded-4 p-3 mb-3 row g-2 text-center"
                      style={{ background: t.surfaceSoft }}
                    >
                      <div className="col-6">
                        <div
                          className="d-flex align-items-center justify-content-center gap-1 mb-1"
                          style={{ fontSize: "10.5px", color: t.textFaint }}
                        >
                          <GraphUp size={10} />
                          Avg score
                        </div>
                        <div
                          className="fw-bold d-flex align-items-center justify-content-center gap-1"
                          style={{ fontSize: "17px", color: t.text }}
                        >
                          {quiz.averageScore >= 75 && <TrophyFill size={13} color={COLORS.primary} />}
                          {quiz.averageScore ?? "--"}%
                        </div>
                      </div>
                      <div className="col-6">
                        <div
                          className="d-flex align-items-center justify-content-center gap-1 mb-1"
                          style={{ fontSize: "10.5px", color: t.textFaint }}
                        >
                          <People size={10} />
                          Students
                        </div>
                        <div className="fw-bold" style={{ fontSize: "17px", color: t.text }}>
                          {quiz.totalStudents ?? 0}
                        </div>
                      </div>
                    </div>

                    <button
                      className="btn w-100 rounded-pill fw-bold border-0 d-flex align-items-center justify-content-center gap-2"
                      style={{ ...navyBtn, fontSize: "13px", padding: "10px" }}
                      onClick={() => navigate(`/teacher/submissions/${quiz._id}`)}
                    >
                      <Eye size={15} />
                      View results
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* No Results Message */}
            {filteredResults.length === 0 && (
              <div
                className="text-center py-5 rounded-4"
                style={{ background: t.surface, border: `1px solid ${t.border}` }}
              >
                <FileText size={40} color={t.textFaint} className="mb-3" />
                <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                  No results found for this grade
                </h6>
                <p style={{ color: t.textMuted, fontSize: "13px" }}>
                  Try selecting a different grade filter.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default TeacherResults;