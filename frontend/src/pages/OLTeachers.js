import React, { useState, useEffect } from "react";
import { useNavigate, NavLink } from "react-router-dom";
import { ArrowLeft } from "react-bootstrap-icons";
import API from "../services/api";
import maleTeacher from "../assets/maleTeacher.png";
import femaleTeacher from "../assets/femaleTeacher.png";
import { OL_GRADES } from "../utils/classLevels";

function OLTeachers() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);
  const [teachers, setTeachers] = useState([]);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  const loadTeachers = async () => {
    try {
      const res = await API.get("/teachers");

      // Show only O/L teachers (Grades 6-11)
      const olTeachers = res.data.filter((teacher) => {
        if (teacher.grades && Array.isArray(teacher.grades)) {
          return teacher.grades.some((grade) =>
            OL_GRADES.includes(grade.toString())
          );
        }
        return false;
      });

      setTeachers(olTeachers);
    } catch (error) {
      console.error("Error loading teachers:", error);
    }
  };

  useEffect(() => {
    loadTeachers();
  }, []);

  return (
    <div
      style={{
        background: darkMode ? "#2f343a" : "#ffffff",
        minHeight: "100vh",
      }}
    >
      {/* Navbar - Same as Contact page */}
      <nav
        className="navbar navbar-expand-lg"
        style={{
          background: darkMode ? "#3a4047" : "#f2f2f2",
          height: "70px"
        }}
      >
        <div className="container">
          <div className="navbar-nav">
            <button
              className="btn btn-link text-dark text-decoration-none me-3"
              onClick={() => navigate("/")}
              style={{
                color: darkMode ? "#ffffff" : "#000000",
              }}
            >
              Home
            </button>

            <NavLink
              to="/contact"
              className={({ isActive }) =>
                isActive
                  ? "btn btn-outline-dark rounded-0 me-3"
                  : "btn btn-link text-dark text-decoration-none me-3"
              }
              style={{
                color: darkMode ? "#ffffff" : "#000000",
              }}
            >
              Contact
            </NavLink>

            <button
              className="btn btn-link text-dark text-decoration-none me-3"
              onClick={() => navigate("/ourlecturers")}
              style={{
                color: darkMode ? "#ffffff" : "#000000",
              }}
            >
              Our Lecturers
            </button>
          </div>

          <div className="ms-auto">
            <button
              className="btn btn-dark me-3 px-4"
              onClick={() => navigate("/login")}
            >
              Login
            </button>

            <button
              className="btn btn-dark px-4"
              onClick={() => navigate("/register")}
            >
              Register
            </button>
          </div>
        </div>
      </nav>

      {/* Back Button */}
      <div className="container px-5 pt-4">
        <button
          className="btn btn-light shadow-sm rounded-pill px-4 py-2 fw-semibold"
          onClick={() => navigate("/")}
          style={{
            border: "1px solid #dee2e6",
          }}
        >
          <ArrowLeft className="me-2" />
          Back to Home
        </button>
      </div>

      {/* Page Header */}
      <div className="text-center mb-5">
        <h1
          className="fw-bold"
          style={{
            color: darkMode ? "#ffffff" : "#000000",
            fontSize: "42px",
          }}
        >
          O/L Teachers
        </h1>
        <p
          style={{
            color: darkMode ? "#d1d5db" : "#6c757d",
            fontSize: "18px",
          }}
        >
          Meet our experienced Ordinary Level teaching staff
        </p>
      </div>

      {/* Filter Buttons */}
      <div className="container px-5 py-4">
        <div className="d-flex justify-content-center gap-4 mb-5">
          <button
            className="btn fw-bold rounded-pill px-4 py-2"
            style={{
              backgroundColor: darkMode ? "#3a4047" : "#ffffff",
              color: "#0033cc",
              border: "2px solid #0033cc",
              minWidth: "170px"
            }}
            onClick={() => navigate("/allteachers")}
          >
            All Teachers
          </button>

          <button
            className="btn fw-bold rounded-pill px-4 py-2"
            style={{
              backgroundColor: "#0033cc",
              color: "#ffffff",
              border: "none",
              minWidth: "170px"
            }}
          >
            O/L Teachers
          </button>

          <button
            className="btn fw-bold rounded-pill px-4 py-2"
            style={{
              backgroundColor: darkMode ? "#3a4047" : "#ffffff",
              color: "#0033cc",
              border: "2px solid #0033cc",
              minWidth: "170px"
            }}
            onClick={() => navigate("/alteachers")}
          >
            A/L Teachers
          </button>
        </div>

        {/* Teacher Cards - Shows only O/L teachers */}
        <div className="row justify-content-center g-3">
          {teachers.map((teacher, index) => (
            <div className="col-lg-8 mb-3" key={index}>
              <div
                className="card border-0 rounded-4 shadow-sm"
                style={{
                  cursor: "pointer",
                  background: darkMode ? "#3a4047" : "#ffffff",
                  color: darkMode ? "#ffffff" : "#000000",
                  padding: "20px",
                  transition: "0.3s",
                  margin: "0 auto",
                  maxWidth: "800px",
                }}
                onClick={() =>
                  navigate("/teacherprofile", {
                    state: {
                      teacherId: teacher._id,
                    },
                  })
                }
              >
                <div className="card-body p-0">
                  <div className="d-flex align-items-center">
                    <img
                      src={teacher.gender === "Female" ? femaleTeacher : maleTeacher}
                      alt={teacher.name}
                      width="120"
                      height="120"
                      style={{
                        objectFit: "cover",
                        borderRadius: "20px",
                      }}
                    />

                    <div className="ms-4">
                      <span
                        className="badge rounded-pill mb-2"
                        style={{
                          backgroundColor: "#e8f0ff",
                          color: "#0033cc",
                          padding: "6px 12px",
                          fontSize: "24px",
                          fontWeight: "600",
                        }}
                      >
                        {teacher.subject || "Subject"}
                      </span>

                      <h6
                        className="fw-bold mb-0"
                        style={{
                          fontSize: "28px",
                        }}
                      >
                        {teacher.name || "Teacher"}
                      </h6>

                      <p
                        className="mb-0 mt-2"
                        style={{
                          color: darkMode ? "#d1d5db" : "#6c757d",
                          fontSize: "14px",
                        }}
                      >
                        Ordinary Level Teacher
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* No Teachers Message */}
        {teachers.length === 0 && (
          <div className="text-center py-5">
            <h3
              style={{
                color: darkMode ? "#ffffff" : "#000000",
              }}
            >
              No O/L teachers found
            </h3>
            <p
              style={{
                color: darkMode ? "#d1d5db" : "#6c757d",
              }}
            >
              O/L teachers will appear here once added
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default OLTeachers;