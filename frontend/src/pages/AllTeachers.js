import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  MortarboardFill,
  CollectionFill,
  BookFill,
} from "react-bootstrap-icons";

import maleTeacher from "../assets/maleTeacher.png";
import femaleTeacher from "../assets/femaleTeacher.png";
import API from "../services/api";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the avatar ring, the specialty pill, the role
// label, and the single "All teachers" active filter. Navy is the real
// second accent — the initials avatar fill, the teacher's name, and the
// O/L, A/L ghost filter buttons. No stray blues (#0033cc), no black
// buttons, no bootstrap defaults.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function AllTeachers() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);
  const [teachers, setTeachers] = useState([]);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  const loadTeachers = async () => {
    try {
      // Public "Our Teachers" page — always shows every teacher, regardless
      // of who's logged in. Enrolled-only filtering lives on the Student
      // Dashboard's own Teachers page (StudentTeachers.js) instead.
      const res = await API.get("/teachers");

      setTeachers(res.data);
    } catch (error) {
      console.error("Error loading teachers:", error);
    }
  };

  useEffect(() => {
    loadTeachers();
  }, []);

  // keep the carousel index in range whenever the teacher list changes
  useEffect(() => {
    if (current >= teachers.length) setCurrent(0);
  }, [teachers, current]);

  const goPrev = () => {
    setCurrent((c) => (teachers.length === 0 ? 0 : (c - 1 + teachers.length) % teachers.length));
  };

  const goNext = () => {
    setCurrent((c) => (teachers.length === 0 ? 0 : (c + 1) % teachers.length));
  };

  // ---- theme tokens (derived only from navy / orange / white / bg) ----
  const t = {
    page: darkMode ? COLORS.navy : COLORS.white,
    surface: darkMode ? "rgba(255,255,255,0.06)" : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.05)" : COLORS.bg,
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.10)",
    text: darkMode ? COLORS.white : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "rgba(0,24,69,0.35)",
  };

  const ghostNavyBtn = { background: darkMode ? "rgba(255,255,255,0.06)" : COLORS.white, color: COLORS.navy, border: `2px solid ${COLORS.navy}` };
  const primaryPill = { background: COLORS.primary, color: COLORS.white, border: "none" };

  const initialsOf = (name) =>
    (name || "")
      .split(" ")
      .map((w) => w[0])
      .join("")
      .substring(0, 2)
      .toUpperCase() || "T";

  const fallbackPhoto = (teacher) => (teacher.gender === "Female" ? femaleTeacher : maleTeacher);

  const teacher = teachers[current];

  return (
    <div style={{ background: t.page, minHeight: "100vh" }}>
      {/* ================= BACK BUTTON ================= */}
      <div className="container px-5 pt-4">
        <button
          className="btn rounded-pill px-4 py-2 fw-bold"
          onClick={() => navigate("/")}
          style={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` }}
        >
          <ArrowLeft className="me-2" size={16} />
          Back to home
        </button>
      </div>

      {/* ================= PAGE HEADER ================= */}
      <div className="text-center mb-5 mt-4">
        <h1 className="fw-bold" style={{ color: t.text, fontSize: "42px" }}>
          Our Teachers
        </h1>
        <p style={{ color: t.textMuted, fontSize: "18px" }}>Meet our experienced and dedicated teaching staff</p>
      </div>

      {/* ================= FILTER BUTTONS ================= */}
      <div className="container px-5 py-4">
        <div className="d-flex justify-content-center gap-3 mb-5 flex-wrap">
          <button className="btn rounded-pill fw-bold px-4 py-2 border-0" style={{ ...primaryPill, minWidth: "170px" }}>
            All Teachers
          </button>

          <button
            className="btn fw-bold rounded-pill px-4 py-2"
            style={{ ...ghostNavyBtn, minWidth: "170px" }}
            onClick={() => navigate("/olteachers")}
          >
            O/L Teachers
          </button>

          <button
            className="btn fw-bold rounded-pill px-4 py-2"
            style={{ ...ghostNavyBtn, minWidth: "170px" }}
            onClick={() => navigate("/alteachers")}
          >
            A/L Teachers
          </button>
        </div>

        {/* ================= TEACHER SPOTLIGHT CAROUSEL ================= */}
        {teacher ? (
          <div className="d-flex align-items-center justify-content-center gap-3 gap-md-4 mb-5">
            <button
              className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
              style={{ width: "44px", height: "44px", background: t.surface, border: `1px solid ${t.border}`, cursor: "pointer" }}
              onClick={goPrev}
              aria-label="Previous teacher"
            >
              <ChevronLeft size={18} color={COLORS.navy} />
            </button>

            <div
              className="rounded-4 shadow-sm p-4 p-md-5"
              style={{
                background: t.surface,
                border: `1px solid ${t.border}`,
                maxWidth: "820px",
                width: "100%",
                cursor: "pointer",
              }}
              onClick={() => navigate("/teacherprofile", { state: { teacherId: teacher._id } })}
            >
              <div className="row align-items-center g-4">
                {/* Avatar */}
                <div className="col-md-4 text-center">
                  <div
                    className="rounded-circle mx-auto d-flex align-items-center justify-content-center overflow-hidden"
                    style={{
                      width: "180px",
                      height: "180px",
                      border: `4px solid ${COLORS.primary}`,
                      background: COLORS.navy,
                    }}
                  >
                    {teacher.image ? (
                      <img
                        src={teacher.image}
                        alt={teacher.name || "Teacher"}
                        width="180"
                        height="180"
                        style={{ objectFit: "cover", width: "100%", height: "100%" }}
                        onError={(e) => {
                          e.currentTarget.src = fallbackPhoto(teacher);
                        }}
                      />
                    ) : (
                      <span className="fw-bold" style={{ color: COLORS.white, fontSize: "48px" }}>
                        {initialsOf(teacher.name)}
                      </span>
                    )}
                  </div>

                  <span
                    className="d-inline-block rounded-pill mt-3 fw-bold text-uppercase"
                    style={{
                      background: darkMode ? "rgba(255,146,4,0.18)" : "rgba(255,146,4,0.12)",
                      color: COLORS.primary,
                      fontSize: "11px",
                      letterSpacing: "0.5px",
                      padding: "6px 14px",
                    }}
                  >
                    {teacher.subject || "General"}
                  </span>
                </div>

                {/* Details */}
                <div className="col-md-8">
                  <h3 className="fw-bold mb-1" style={{ color: t.text }}>
                    {teacher.name || "Teacher Name"}
                  </h3>
                  <div className="fw-bold mb-3" style={{ color: COLORS.primary, fontSize: "14.5px" }}>
                    {teacher.subject ? `${teacher.subject} Teacher` : "Subject Teacher"}
                  </div>

                  <p style={{ color: t.textMuted, fontSize: "14.5px", lineHeight: 1.6 }} className="mb-4">
                    {teacher.bio ||
                      `An experienced ${teacher.subject || "subject"} teacher dedicated to helping students reach their full potential.`}
                  </p>

                  <div className="row g-0 rounded-4 p-3" style={{ background: t.surfaceSoft }}>
                    <div className="col-4 text-center">
                      <MortarboardFill size={20} color={COLORS.navy} className="mb-1" />
                      <div className="fw-bold" style={{ color: t.text, fontSize: "16px" }}>
                        {teacher.experience ? `${teacher.experience}+` : "5+"}
                      </div>
                      <small style={{ color: t.textFaint, fontSize: "11px" }}>Years experience</small>
                    </div>
                    <div className="col-4 text-center" style={{ borderLeft: `1px solid ${t.border}`, borderRight: `1px solid ${t.border}` }}>
                      <CollectionFill size={20} color={COLORS.navy} className="mb-1" />
                      <div className="fw-bold" style={{ color: t.text, fontSize: "16px" }}>
                        {(teacher.grades?.length || 0) + (teacher.alBatches?.length || 0)}
                      </div>
                      <small style={{ color: t.textFaint, fontSize: "11px" }}>Grades taught</small>
                    </div>
                    <div className="col-4 text-center">
                      <BookFill size={20} color={COLORS.navy} className="mb-1" />
                      <div className="fw-bold" style={{ color: t.text, fontSize: "16px" }}>
                        {teacher.subject || "General"}
                      </div>
                      <small style={{ color: t.textFaint, fontSize: "11px" }}>Speciality</small>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <button
              className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
              style={{ width: "44px", height: "44px", background: t.surface, border: `1px solid ${t.border}`, cursor: "pointer" }}
              onClick={goNext}
              aria-label="Next teacher"
            >
              <ChevronRight size={18} color={COLORS.navy} />
            </button>
          </div>
        ) : (
          <div className="text-center py-5">
            <h3 style={{ color: t.text }}>No teachers found</h3>
            <p style={{ color: t.textMuted }}>Teachers will appear here once added</p>
          </div>
        )}

        {/* ================= DOT INDICATORS ================= */}
        {teachers.length > 1 && (
          <div className="d-flex justify-content-center gap-2 mb-5">
            {teachers.map((_, i) => (
              <button
                key={i}
                onClick={() => setCurrent(i)}
                aria-label={`Go to teacher ${i + 1}`}
                className="rounded-circle border-0 p-0"
                style={{
                  width: i === current ? "22px" : "8px",
                  height: "8px",
                  borderRadius: "999px",
                  background: i === current ? COLORS.primary : t.border,
                  transition: "all 0.2s ease",
                  cursor: "pointer",
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default AllTeachers;