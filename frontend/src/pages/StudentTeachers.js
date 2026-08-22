import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { PersonVideo, Mortarboard } from "react-bootstrap-icons";
import StudentSidebar from "../components/StudentSlidebar";
import StudentTopBar from "../components/StudentTopBar";
import API from "../services/api";
import { teacherPhotoUrl } from "../utils/fileUrls";

// ---- Brand tokens (matches MyCourses.js / AllTeachers.js) ----
const BRAND = {
  primary: "#FF9204",
  primaryDark: "#E67E00",
  primarySoft: "rgba(255, 146, 4, 0.1)",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function initialsOf(name = "") {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();
}

function StudentTeachers() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);
  const [student] = useState({ fullName: "", profileImage: "" });
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  useEffect(() => {
    loadEnrolledTeachers();
  }, []);

  const loadEnrolledTeachers = async () => {
    try {
      setLoading(true);
      const studentId = localStorage.getItem("userId");

      const res = await API.get(`/enrollments/student/${studentId}`);

      // only cards for enrollments whose course/teacher populated successfully
      const valid = (res.data || []).filter(
        (e) => e.courseId && e.courseId.teacherId
      );

      setEnrollments(valid);
    } catch (error) {
      console.error("Error loading enrolled teachers:", error);
      setEnrollments([]);
    } finally {
      setLoading(false);
    }
  };

  const goToCourse = () => {
    navigate("/mycourses");
  };

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <StudentSidebar />

      <div
        className="flex-grow-1"
        style={{
          background: darkMode ? "#001845" : BRAND.bg,
          minHeight: "100vh",
          overflowY: "auto",
          height: "100vh",
        }}
      >
        <div className="px-5">
          <StudentTopBar
            darkMode={darkMode}
            student={student}
            title="Teachers"
            subtitle={
              enrollments.length > 0
                ? `${enrollments.length} teacher${enrollments.length !== 1 ? "s" : ""} you're enrolled with`
                : ""
            }
          />
        </div>

        {/* No maxWidth cap — same fix as MyCourses.js: the 3-column grid
        below (row g-4 / col-lg-4 col-md-6) fills whatever width the main
        content area actually has instead of stopping at a fixed 1200px. */}
        <div className="px-5 py-4">
          {loading ? (
            <div className="row g-4">
              {[1, 2, 3].map((i) => (
                <div className="col-lg-4 col-md-6" key={i}>
                  <div
                    className="rounded-4"
                    style={{
                      height: "220px",
                      background: darkMode ? "rgba(255,255,255,0.03)" : BRAND.white,
                      border: `1px solid ${darkMode ? "rgba(255,255,255,0.06)" : "rgba(0,24,69,0.06)"}`,
                    }}
                  />
                </div>
              ))}
            </div>
          ) : enrollments.length === 0 ? (
            <div
              className="text-center rounded-4 py-5"
              style={{
                background: darkMode ? "rgba(255,255,255,0.03)" : BRAND.white,
                border: `1px solid ${darkMode ? "rgba(255,255,255,0.06)" : "rgba(0,24,69,0.06)"}`,
              }}
            >
              <PersonVideo size={40} color={BRAND.primary} />
              <h4 className="mt-3 fw-bold" style={{ color: darkMode ? BRAND.white : BRAND.navy }}>
                You haven't enrolled with any teachers yet.
              </h4>
              <p style={{ color: darkMode ? "#a0aec0" : "#718096", fontSize: "14px" }}>
                Once you enroll in a class, your teachers will show up here.
              </p>
            </div>
          ) : (
            <div className="row g-4">
              {enrollments.map((enrollment) => {
                const course = enrollment.courseId;
                const teacher = course.teacherId;

                return (
                  <div className="col-lg-4 col-md-6" key={enrollment._id}>
                    <div
                      role="button"
                      className="rounded-4 h-100 p-4"
                      style={{
                        background: darkMode ? "rgba(255,255,255,0.03)" : BRAND.white,
                        border: `1px solid ${darkMode ? "rgba(255,255,255,0.06)" : "rgba(0,24,69,0.06)"}`,
                        cursor: "pointer",
                        transition: "all 0.2s ease",
                      }}
                      onClick={goToCourse}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.transform = "translateY(-4px)";
                        e.currentTarget.style.boxShadow = "0 12px 32px rgba(0,24,69,0.10)";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = "translateY(0)";
                        e.currentTarget.style.boxShadow = "none";
                      }}
                    >
                      <div className="d-flex align-items-center mb-3">
                        {teacherPhotoUrl(teacher) ? (
                          <img
                            src={teacherPhotoUrl(teacher)}
                            alt={teacher.name}
                            className="rounded-circle me-3"
                            style={{ width: "56px", height: "56px", objectFit: "cover" }}
                          />
                        ) : (
                          <div
                            className="rounded-circle d-flex justify-content-center align-items-center fw-bold me-3 flex-shrink-0"
                            style={{
                              width: "56px",
                              height: "56px",
                              background: BRAND.primarySoft,
                              color: BRAND.primaryDark,
                              fontSize: "17px",
                            }}
                          >
                            {initialsOf(teacher.name)}
                          </div>
                        )}
                        <div>
                          <h5 className="fw-bold mb-0" style={{ color: darkMode ? BRAND.white : BRAND.navy, fontSize: "16px" }}>
                            {teacher.name || "Teacher"}
                          </h5>
                          <small style={{ color: darkMode ? "#a0aec0" : "#718096" }}>
                            {course.subject}
                          </small>
                        </div>
                      </div>

                      <div className="d-flex flex-wrap gap-2">
                        <span
                          className="rounded-pill px-3 py-1 fw-bold"
                          style={{ background: "rgba(0,24,69,0.08)", color: BRAND.navy, fontSize: "11px" }}
                        >
                          <Mortarboard className="me-1" size={11} />
                          {course.grade}
                        </span>
                        {course.classType && (
                          <span
                            className="rounded-pill px-3 py-1 fw-bold"
                            style={{ background: BRAND.primarySoft, color: BRAND.primaryDark, fontSize: "11px" }}
                          >
                            {course.classType}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default StudentTeachers;
