import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Bell, ChevronDown } from "react-bootstrap-icons";
import profile from "../assets/profile.png";
import teacher from "../assets/profile.png";
import API from "../services/api";

function Teachers() {
  const navigate = useNavigate();
  const location = useLocation();
  const { state } = location;

  const [teacherData, setTeacherData] = useState(null);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  const loadTeacher = async () => {
    try {
      const res = await API.get(`/teachers/${state.teacherId}`);
      setTeacherData(res.data);
    } catch (error) {
      console.error("Error loading teacher:", error);
    }
  };

  const loadCourses = async () => {
    try {
      const res = await API.get(`/courses/teacher/${state.teacherId}`);
      setCourses(res.data);
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    if (state?.teacherId) {
      loadTeacher();
      loadCourses();
    }
    setLoading(false);
  }, [state]);

  // Handle case when no teacher data is available
  if (!state?.teacherId) {
    return (
      <div className="container text-center mt-5">
        <h2>No teacher selected</h2>
        <button
          className="btn btn-primary mt-3"
          onClick={() => navigate("/allteachers")}
        >
          Back to Teachers
        </button>
      </div>
    );
  }

  return (
    <div
      className="container-fluid p-0"
      style={{
        background: darkMode ? "#2f343a" : "#eef2f7",
        minHeight: "100vh",
      }}
    >
      {/* Top Navbar */}
      <div
        className="shadow-sm px-5 py-3 d-flex justify-content-between align-items-center"
        style={{
          background: darkMode ? "#3a4047" : "#ffffff",
          color: darkMode ? "#ffffff" : "#000000",
        }}
      >
        <h2 className="fw-bold mb-0">Teacher Profile</h2>

        <div className="d-flex align-items-center">
          <Bell size={22} className="me-4" color={darkMode ? "#ffffff" : "#000000"} />

          <img
            src={profile}
            alt="profile"
            style={{
              width: "55px",
              height: "55px",
              borderRadius: "50%",
              objectFit: "cover",
            }}
          />

          <div
            className="ms-3"
            style={{ cursor: "pointer" }}
            onClick={() => navigate("/studentprofile")}
          >
            <h5 className="mb-0 fw-bold">User</h5>
            <small className="text-muted">Student</small>
          </div>

          <ChevronDown className="ms-3" color={darkMode ? "#ffffff" : "#000000"} />
        </div>
      </div>

      {/* Teacher Profile Section */}
      <div className="container-fluid p-4">
        <div
          className="card border-0 shadow rounded-4"
          style={{
            background: darkMode ? "#3a4047" : "#ffffff",
            color: darkMode ? "#ffffff" : "#000000",
          }}
        >
          <div className="card-body">
            <div className="d-flex align-items-center mb-4">
              <img
                src={teacher}
                alt="teacher"
                style={{
                  width: "100px",
                  height: "100px",
                  borderRadius: "50%",
                  objectFit: "cover",
                }}
              />
              <div className="ms-4">
                <h2 className="fw-bold mb-1">
                  {teacherData?.name || "Teacher Name"}
                </h2>

                <h5 className="text-primary mb-2">
                  {teacherData?.subject || "Subject"}
                </h5>

                <h4 style={{ fontSize: "16px" }}>
                  {teacherData?.email || "email@example.com"}
                </h4>

                <h3 style={{ fontSize: "16px" }}>
                  {teacherData?.phone || "Phone Number"}
                </h3>
              </div>
            </div>

            {/* Grade Buttons */}
            <div className="d-flex flex-wrap gap-3 mb-5">
              {teacherData?.grades?.map((grade, index) => (
                <button
                  key={index}
                  className="btn btn-primary rounded-pill px-4"
                >
                   {grade}
                </button>
              ))}
            </div>

            <h2 className="fw-bold mb-4">Weekly Class Schedule</h2>

            {loading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Loading...</span>
                </div>
              </div>
            ) : courses.length === 0 ? (
              <div className="text-center py-5">
                <h5 className="text-muted">No courses available</h5>
              </div>
            ) : (
              courses.map((item) => (
                <div
                  key={item._id}
                  className="card border-0 shadow rounded-4 mb-4"
                  style={{
                    background: darkMode ? "#2f343a" : "#ffffff",
                    color: darkMode ? "#ffffff" : "#000000",
                  }}
                >
                  <div className="card-body">
                    <div className="row align-items-center">
                      <div className="col-lg-4">
                        <h3 style={{ fontSize: "20px" }}>{item.day || "Day"}</h3>
                        <h4 style={{ fontSize: "16px" }}>
                          {item.startTime || "Start"} - {item.endTime || "End"}
                        </h4>
                      </div>

                      <div className="col-lg-2">
                        <h4 style={{ fontSize: "16px" }}> {item.grade || "N/A"}</h4>
                      </div>

                      <div className="col-lg-2">
                        <h4 style={{ fontSize: "16px" }}>
                          Rs. {item.monthlyFee || "0"}.00
                        </h4>
                      </div>







{/* 

                      <div className="col-lg-4 d-flex gap-3 justify-content-lg-end">
                        <button className="btn btn-outline-primary rounded-pill px-4">
                          Payment
                        </button>

                        <button
                          className="btn btn-primary rounded-pill px-4"
                          onClick={() =>
                            navigate("/bank-slip-upload", {
                              state: {
                                teacher: teacherData?.name,
                                subject: teacherData?.subject,
                                grade: item.grade,
                                amount: item.monthlyFee,
                              },
                            })
                          }
                        >
                          Upload Slip
                        </button>
                      </div>*/}

                    </div>
                  </div>
                </div>
              ))
            )}

            {/* Back Button */}
            <div className="text-end mt-4">
              <button
                className="btn btn-outline-secondary rounded-pill px-5"
                onClick={() => navigate(-1)}
              >
                ← Back
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Teachers;