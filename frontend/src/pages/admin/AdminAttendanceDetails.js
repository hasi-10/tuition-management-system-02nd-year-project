import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

import {
  CalendarEventFill,
  PersonFill,
  BookFill,
  ClockFill,
  CameraVideoFill,
  MortarboardFill,
} from "react-bootstrap-icons";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";

function AdminAttendanceDetails() {
  const navigate = useNavigate();
  const { courseId } = useParams();

  const [darkMode, setDarkMode] = useState(false);
  const [course, setCourse] = useState(null);
  const [report, setReport] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [courseRes, reportRes] = await Promise.all([
        axios.get(`http://localhost:5000/api/courses/${courseId}`),
        axios.get(`http://localhost:5000/api/attendance-reports/course/${courseId}`),
      ]);

      setCourse(courseRes.data);
      setReport(reportRes.data.data || []);
    } catch (err) {
      console.log(err);
    } finally {
      setLoading(false);
    }
  };

  const totalSessions = report.length > 0 ? report[0].totalSessions : 0;
  const avgPercentage =
    report.length > 0
      ? Math.round(report.reduce((sum, r) => sum + r.percentage, 0) / report.length)
      : 0;

  const downloadAttendancePDF = () => {
    if (!course) return;

    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text("O'Guru Online Institute", 14, 20);

    doc.setFontSize(15);
    doc.text("Class Attendance Report", 14, 30);

    doc.setFontSize(11);
    doc.text(`Subject : ${course.subject}`, 14, 45);
    doc.text(`Teacher : ${course.teacherName}`, 14, 53);
    doc.text(
      `Grade : ${course.classType ? `${course.grade} - ${course.classType}` : course.grade}`,
      14,
      61
    );
    doc.text(`Schedule : ${course.day}, ${course.startTime} - ${course.endTime}`, 14, 69);
    doc.text(`Classes completed : ${totalSessions}`, 14, 77);

    autoTable(doc, {
      startY: 87,
      head: [["Student", "Email", "Attended", "Percentage"]],
      body: report.map((r) => [
        r.studentName,
        r.email,
        `${r.attendedCount}/${r.totalSessions}`,
        `${r.percentage}%`,
      ]),
    });

    const finalY = doc.lastAutoTable.finalY + 15;
    doc.text(`Enrolled Students : ${report.length}`, 14, finalY);
    doc.text(`Average Attendance Rate : ${avgPercentage}%`, 14, finalY + 8);

    doc.save(`Attendance_${course.subject.replace(/\s+/g, "_")}.pdf`);
  };

  if (loading || !course) {
    return (
      <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
        <div className="row g-0" style={{ height: "100vh" }}>
          <AdminSidebar />
          <div
            className="col-lg-9 col-xl-10 d-flex align-items-center justify-content-center"
            style={{ background: darkMode ? "#2f343a" : "#eef2f7", height: "100vh" }}
          >
            <span style={{ color: darkMode ? "#fff" : "#001845" }}>
              {loading ? "Loading attendance details..." : "Course not found."}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />

        <div
          className="col-lg-9 col-xl-10"
          style={{
            background: darkMode ? "#2f343a" : "#eef2f7",
            height: "100vh",
            overflowY: "auto",
          }}
        >
          <AdminTopNavbar title="Attendance Details" subtitle="View attendance for a course" />

          <div className="container-fluid p-4">
            {/* ================= CLASS INFORMATION ================= */}
            <div
              className="card border-0 shadow rounded-4 mb-4"
              style={{
                background: darkMode ? "#3a4047" : "#ffffff",
                color: darkMode ? "#ffffff" : "#000000",
              }}
            >
              <div className="card-body p-4">
                <h4 className="fw-bold mb-4">Class Information</h4>

                <div className="row">
                  <div className="col-md-6 mb-4">
                    <h6 className="fw-bold" style={{ color: darkMode ? "#d1d5db" : "#6c757d" }}>
                      <BookFill className="me-2" />
                      Subject
                    </h6>
                    <p className="fs-5 fw-bold">{course.subject}</p>
                  </div>

                  <div className="col-md-6 mb-4">
                    <h6 className="fw-bold" style={{ color: darkMode ? "#d1d5db" : "#6c757d" }}>
                      <PersonFill className="me-2" />
                      Teacher
                    </h6>
                    <p className="fs-5">{course.teacherName}</p>
                  </div>

                  <div className="col-md-6 mb-4">
                    <h6 className="fw-bold" style={{ color: darkMode ? "#d1d5db" : "#6c757d" }}>
                      <MortarboardFill className="me-2" />
                      Grade
                    </h6>
                    <span className="badge bg-primary fs-6 px-3 py-2">
                      {course.classType ? `${course.grade} – ${course.classType}` : course.grade}
                    </span>
                  </div>

                  <div className="col-md-6 mb-4">
                    <h6 className="fw-bold" style={{ color: darkMode ? "#d1d5db" : "#6c757d" }}>
                      <ClockFill className="me-2" />
                      Schedule
                    </h6>
                    <p className="fs-5">
                      {course.day}, {course.startTime} - {course.endTime}
                    </p>
                  </div>

                  <div className="col-md-6 mb-4">
                    <h6 className="fw-bold" style={{ color: darkMode ? "#d1d5db" : "#6c757d" }}>
                      <CalendarEventFill className="me-2" />
                      Classes completed
                    </h6>
                    <p className="fs-5">{totalSessions}</p>
                  </div>

                  <div className="col-md-6 mb-4">
                    <h6 className="fw-bold" style={{ color: darkMode ? "#d1d5db" : "#6c757d" }}>
                      <CameraVideoFill className="me-2" />
                      Meeting access
                    </h6>
                    <span className={`badge ${course.meetingOpen ? "bg-success" : "bg-danger"} fs-6 px-3 py-2`}>
                      {course.meetingOpen ? "Open" : "Closed"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* ================= STUDENT ATTENDANCE ================= */}
            <div
              className="card border-0 shadow rounded-4 mb-4"
              style={{
                background: darkMode ? "#3a4047" : "#ffffff",
                color: darkMode ? "#ffffff" : "#000000",
              }}
            >
              <div className="card-body p-4">
                <h4 className="fw-bold mb-4">Student Attendance</h4>

                {report.length === 0 ? (
                  <p className="text-muted mb-0">No enrolled students yet.</p>
                ) : (
                  <div className="table-responsive">
                    <table className="table align-middle">
                      <thead>
                        <tr style={{ background: darkMode ? "#495057" : "#f8f9fa" }}>
                          <th>Student Name</th>
                          <th>Email</th>
                          <th>Classes Attended</th>
                          <th>Attendance Rate</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.map((r) => (
                          <tr
                            key={r.studentId}
                            style={{
                              background: darkMode ? "#3a4047" : "#ffffff",
                              color: darkMode ? "#ffffff" : "#000000",
                            }}
                          >
                            <td className="fw-bold">{r.studentName}</td>
                            <td>{r.email}</td>
                            <td>
                              {r.attendedCount}/{r.totalSessions}
                            </td>
                            <td>
                              <span
                                className={`badge ${
                                  r.percentage >= 85
                                    ? "bg-success"
                                    : r.percentage >= 70
                                    ? "bg-warning text-dark"
                                    : "bg-danger"
                                } px-3 py-2`}
                              >
                                {r.percentage}%
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* ================= ATTENDANCE SUMMARY ================= */}
            <div
              className="card border-0 shadow rounded-4 mb-4"
              style={{
                background: darkMode ? "#3a4047" : "#ffffff",
                color: darkMode ? "#ffffff" : "#000000",
              }}
            >
              <div className="card-body p-4">
                <h4 className="fw-bold mb-4">Attendance Summary</h4>

                <div className="row">
                  <div className="col-md-4 mb-3">
                    <div
                      className="text-center rounded-4 p-4"
                      style={{ background: darkMode ? "#495057" : "#f8f9fa" }}
                    >
                      <h2 className="fw-bold text-primary">{report.length}</h2>
                      <p className="mb-0 fw-semibold">Enrolled Students</p>
                    </div>
                  </div>

                  <div className="col-md-4 mb-3">
                    <div
                      className="text-center rounded-4 p-4"
                      style={{ background: darkMode ? "#495057" : "#f8f9fa" }}
                    >
                      <h2 className="fw-bold text-info">{totalSessions}</h2>
                      <p className="mb-0 fw-semibold">Classes Completed</p>
                    </div>
                  </div>

                  <div className="col-md-4 mb-3">
                    <div
                      className="text-center rounded-4 p-4"
                      style={{ background: darkMode ? "#495057" : "#f8f9fa" }}
                    >
                      <h2 className="fw-bold text-success">{avgPercentage}%</h2>
                      <p className="mb-0 fw-semibold">Average Attendance</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ================= ACTION BUTTON ================= */}
            <div className="d-flex justify-content-end gap-3 mb-4">
              <button
                className="btn btn-outline-secondary rounded-pill px-4"
                onClick={() => navigate("/admin-class-attendance")}
              >
                ← Back
              </button>

              <button
                className="btn btn-danger rounded-pill px-4"
                onClick={downloadAttendancePDF}
                disabled={report.length === 0}
              >
                Download PDF
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminAttendanceDetails;
