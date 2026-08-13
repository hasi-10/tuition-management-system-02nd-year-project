import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  Filter,
  Eye,
  Trash,
  XLg,
  Telephone,
  Envelope,
  Calendar3,
  MortarboardFill,
  BookFill,
} from "react-bootstrap-icons";
import API from "../../services/api";
import TeacherSidebar from "../../components/Teacher/TeacherSidebar";
import TeacherTopNavbar from "../../components/Teacher/TeacherTopNavbar";
import GradeFilterSelect from "../../components/GradeFilterSelect";
import { formatGradeLabel } from "../../utils/classLevels";
import { getPaymentStatusBadge } from "../../utils/paymentStatus";
import profile from "../../assets/profile.png";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single headline stat (Total students).
// Navy is used as a real second accent (filled action buttons, badges),
// not just body text. Dark mode swaps in navy as the base instead of
// black/gray, and there are no bootstrap contextual blues/greens/yellows.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function TeacherStudent() {
  const [students, setStudents] = useState([]);
  const [filteredStudents, setFilteredStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedGrade, setSelectedGrade] = useState("All Grades");
  const [darkMode, setDarkMode] = useState(
    localStorage.getItem("theme") === "dark"
  );
  const [selectedStudent, setSelectedStudent] = useState(null);
  const navigate = useNavigate();

  // Stats
  const [stats, setStats] = useState({
    total: 0,
    topGrades: [],
  });

  // Monthly Payment Status Indicator — { [studentId]: { status, ... } },
  // same shared map GET /api/payment/status-all also feeds Admin's
  // Students list. Teachers only ever look a status up here; they never
  // set or change one.
  const [paymentStatusMap, setPaymentStatusMap] = useState({});

  useEffect(() => {
    loadStudents();
    loadPaymentStatuses();
  }, []);

  const loadPaymentStatuses = async () => {
    try {
      const res = await API.get("/payment/status-all");
      setPaymentStatusMap(res.data?.data || {});
    } catch (error) {
      console.log(error);
    }
  };

  useEffect(() => {
    filterStudents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchTerm, selectedGrade, students]);

  const loadStudents = async () => {
    setLoading(true);
    try {
      const email = localStorage.getItem("email");
      const teacherRes = await API.get(`/teachers/email/${email}`);
      const teacherId = teacherRes.data._id;

      const response = await API.get(`/enrollments/teacher/${teacherId}`);
      const studentsData = response.data.data || [];
      setStudents(studentsData);
      calculateStats(studentsData);
    } catch (error) {
      console.error("Error loading students:", error);
      setStudents([]);
      calculateStats([]);
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = (studentsData) => {
    const total = studentsData.length;

    const counts = {};
    studentsData.forEach((s) => {
      const label = s.classType ? `${formatGradeLabel(s.grade)} – ${s.classType}` : formatGradeLabel(s.grade);
      counts[label] = (counts[label] || 0) + 1;
    });

    const topGrades = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([label, value]) => ({ label, value }));

    setStats({ total, topGrades });
  };

  const filterStudents = () => {
    let filtered = students;

    if (selectedGrade !== "All Grades") {
      filtered = filtered.filter(
        (student) => student.grade === selectedGrade || student.grade === `Grade ${selectedGrade}`
      );
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase().trim();
      filtered = filtered.filter(
        (student) =>
          (student.fullName || "").toLowerCase().includes(term) ||
          (student.email || "").toLowerCase().includes(term) ||
          (student.phone || "").includes(term)
      );
    }

    setFilteredStudents(filtered);
  };

  const handleSearchChange = (e) => setSearchTerm(e.target.value);

  const handleViewStudent = (student) => {
    setSelectedStudent(student);
  };

  const handleDeleteStudent = async (enrollmentId) => {
    if (!window.confirm("Remove this student from your class list?")) return;

    try {
      await API.put(`/enrollments/${enrollmentId}/expire`);
    } catch (error) {
      console.log(error);
      alert("Failed to remove student.");
      return;
    }

    const updated = students.filter((s) => s.id !== enrollmentId);
    setStudents(updated);
    calculateStats(updated);
    setSelectedStudent(null);
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toISOString().split("T")[0];
  };

  const getGradeDisplay = (student) =>
    student.classType ? `${formatGradeLabel(student.grade)} – ${student.classType}` : formatGradeLabel(student.grade);

  // ---- theme tokens (derived only from navy / orange / white / bg) ----
  const t = {
    page: darkMode ? COLORS.navy : COLORS.bg,
    surface: darkMode ? "rgba(255,255,255,0.06)" : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.04)" : COLORS.bg,
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.10)",
    text: darkMode ? COLORS.white : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "rgba(0,24,69,0.35)",
  };

  const navyFill = darkMode ? "rgba(255,255,255,0.14)" : COLORS.navy;
  const navyFillText = COLORS.white;

  const iconBtn = {
    width: "32px",
    height: "32px",
    borderRadius: "50%",
    border: "none",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  };

  return (
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <TeacherSidebar />

      <div
        className="flex-grow-1"
        style={{
          background: t.page,
          minHeight: "100vh",
          overflowY: "auto",
          height: "100vh",
        }}
      >
        {/* Top Navbar */}
        <TeacherTopNavbar title="My students" subtitle="Dashboard > My students" />

        {/* Main Content */}
        <div className="container-fluid px-4 py-4">
          {/* Filter + Stats Section */}
          <div className="mb-4">
            <div className="row align-items-end g-3">
              <div className="col-md-3">
                <label
                  className="fw-bold mb-2 d-flex align-items-center gap-1"
                  style={{ fontSize: "13px", color: t.text }}
                >
                  <Filter size={14} />
                  Grade
                </label>
                <GradeFilterSelect
                  value={selectedGrade}
                  onChange={setSelectedGrade}
                  format="number"
                  allLabel="All Grades"
                  showClassType={false}
                  className="form-select rounded-pill"
                  style={{
                    background: t.surfaceSoft,
                    color: t.text,
                    border: `1px solid ${t.border}`,
                  }}
                />
              </div>

              <div className="col-md-4">
                <label
                  className="fw-bold mb-2 d-flex align-items-center gap-1"
                  style={{ fontSize: "13px", color: t.text }}
                >
                  <Search size={14} />
                  Search student,Email or Phone No.
                </label>
                <div className="position-relative">
                  <input
                    type="text"
                    className="form-control rounded-pill"
                    placeholder="Search by name, email, or phone"
                    value={searchTerm}
                    onChange={handleSearchChange}
                    style={{
                      paddingLeft: "38px",
                      background: t.surfaceSoft,
                      color: t.text,
                      border: `1px solid ${t.border}`,
                    }}
                  />
                  <Search
                    className="position-absolute"
                    style={{
                      left: "14px",
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: t.textMuted,
                    }}
                    size={15}
                  />
                </div>
              </div>

              <div className="col-md-5">
                <div className="d-flex flex-wrap gap-2 justify-content-md-end">
                  <div
                    className="rounded-4 text-center px-3 py-2"
                    style={{ background: "rgba(255,146,4,0.12)" }}
                  >
                    <div className="fw-bold" style={{ color: COLORS.primary, fontSize: "18px" }}>
                      {stats.total}
                    </div>
                    <div style={{ fontSize: "10.5px", color: COLORS.primary, fontWeight: 700 }}>
                      Total
                    </div>
                  </div>
                  {stats.topGrades.map((chip, i) => (
                    <div
                      key={i}
                      className="rounded-4 text-center px-3 py-2"
                      style={{ background: t.surfaceSoft }}
                    >
                      <div className="fw-bold" style={{ color: t.text, fontSize: "18px" }}>
                        {chip.value}
                      </div>
                      <div style={{ fontSize: "10.5px", color: t.textMuted, fontWeight: 700 }}>
                        {chip.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Students List */}
          <div
            className="rounded-4 p-4"
            style={{ background: t.surface, border: `1px solid ${t.border}` }}
          >
            <h5 className="fw-bold mb-4" style={{ color: t.text }}>
              Students list
            </h5>

            {loading ? (
              <div className="text-center py-5" style={{ color: t.textMuted, fontSize: "13px" }}>
                Loading students...
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="text-center py-5">
                <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                  No students found
                </h6>
                <p style={{ color: t.textMuted, fontSize: "13px" }}>
                  {searchTerm || selectedGrade !== "All Grades"
                    ? "Try adjusting your filters."
                    : "No students enrolled yet."}
                </p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead>
                    <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                      {["No.", "Student name", "Grade", "Subject", "Phone", "Email", "Joined date", "Payment status", ""].map(
                        (h, i) => (
                          <th
                            key={i}
                            style={{
                              fontSize: "11.5px",
                              fontWeight: 700,
                              color: t.textMuted,
                              textTransform: "uppercase",
                              letterSpacing: "0.4px",
                              border: "none",
                              padding: "10px 8px",
                            }}
                          >
                            {h}
                          </th>
                        )
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStudents.map((student, index) => (
                      <tr
                        key={student.id}
                        style={{ borderBottom: `1px solid ${t.border}` }}
                      >
                        <td style={{ color: t.textFaint, fontSize: "13px", padding: "12px 8px" }}>
                          {index + 1}
                        </td>
                        <td style={{ padding: "12px 8px" }}>
                          <div className="d-flex align-items-center gap-2">
                            <img
                              src={
                                student.profileImage
                                  ? `${
                                      process.env.REACT_APP_API_URL ||
                                      "http://localhost:5000"
                                    }/uploads/${student.profileImage}`
                                  : profile
                              }
                              alt={student.fullName}
                              className="rounded-circle"
                              style={{ width: "32px", height: "32px", objectFit: "cover" }}
                            />
                            <span
                              className="fw-bold"
                              style={{ fontSize: "13.5px", color: t.text }}
                            >
                              {student.fullName}
                            </span>
                          </div>
                        </td>
                        <td style={{ padding: "12px 8px" }}>
                          <span
                            className="rounded-pill px-3 py-1 fw-bold"
                            style={{
                              background: navyFill,
                              color: navyFillText,
                              fontSize: "11px",
                            }}
                          >
                            {getGradeDisplay(student)}
                          </span>
                        </td>
                        <td style={{ fontSize: "13px", color: t.textMuted, padding: "12px 8px" }}>
                          {student.subject}
                        </td>
                        <td style={{ fontSize: "13px", color: t.textMuted, padding: "12px 8px" }}>
                          {student.phone}
                        </td>
                        <td style={{ maxWidth: "200px", padding: "12px 8px" }}>
                          <span
                            className="d-block text-truncate"
                            style={{ fontSize: "13px", color: t.textMuted }}
                          >
                            {student.email}
                          </span>
                        </td>
                        <td style={{ fontSize: "13px", color: t.textMuted, padding: "12px 8px" }}>
                          {formatDate(student.joinedDate)}
                        </td>
                        <td style={{ padding: "12px 8px" }}>
                          <span
                            className={getPaymentStatusBadge(paymentStatusMap[student.studentId]?.status).badgeClass}
                            style={{ fontSize: "11px" }}
                          >
                            {getPaymentStatusBadge(paymentStatusMap[student.studentId]?.status).label}
                          </span>
                        </td>
                        <td style={{ padding: "12px 8px" }}>
                          <div className="d-flex align-items-center gap-2">
                            <button
                              title="View details"
                              style={{ ...iconBtn, background: navyFill, color: navyFillText }}
                              onClick={() => handleViewStudent(student)}
                            >
                              <Eye size={14} />
                            </button>
                            <button
                              title="Remove student"
                              style={{
                                ...iconBtn,
                                background: t.surfaceSoft,
                                color: t.textMuted,
                                border: `1px solid ${t.border}`,
                              }}
                              onClick={() => handleDeleteStudent(student.id)}
                            >
                              <Trash size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {filteredStudents.length > 0 && (
              <div className="d-flex flex-wrap justify-content-between align-items-center mt-3 gap-2">
                <small style={{ color: t.textFaint }}>
                  Showing {filteredStudents.length} of {students.length} students
                </small>
                <div className="d-flex gap-2">
                  {["1", "2", "3"].map((p, i) => (
                    <div
                      key={p}
                      className="rounded-pill d-flex align-items-center justify-content-center fw-bold"
                      style={{
                        width: "28px",
                        height: "28px",
                        fontSize: "12px",
                        background: i === 0 ? navyFill : t.surfaceSoft,
                        color: i === 0 ? navyFillText : t.textMuted,
                      }}
                    >
                      {p}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ================= STUDENT DETAILS MODAL ================= */}
      {selectedStudent && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelectedStudent(null);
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
              background: darkMode ? COLORS.navy : COLORS.white,
              width: "100%",
              maxWidth: "420px",
              boxShadow: "0 20px 50px rgba(0,24,69,0.25)",
              overflow: "hidden",
            }}
          >
            <div
              className="d-flex justify-content-between align-items-center px-4 py-3"
              style={{ borderBottom: `1px solid ${t.border}` }}
            >
              <h6 className="fw-bold mb-0" style={{ color: t.text }}>
                Student details
              </h6>
              <button
                onClick={() => setSelectedStudent(null)}
                className="d-flex align-items-center justify-content-center border-0"
                style={{
                  width: "30px",
                  height: "30px",
                  borderRadius: "50%",
                  background: t.surfaceSoft,
                  color: t.text,
                }}
              >
                <XLg size={13} />
              </button>
            </div>

            <div className="text-center p-4">
              <img
                src={
                  selectedStudent.profileImage
                    ? `${
                        process.env.REACT_APP_API_URL || "http://localhost:5000"
                      }/uploads/${selectedStudent.profileImage}`
                    : profile
                }
                alt={selectedStudent.fullName}
                className="rounded-circle mb-3"
                style={{
                  width: "84px",
                  height: "84px",
                  objectFit: "cover",
                  border: `3px solid ${t.border}`,
                }}
              />
              <h5 className="fw-bold mb-1" style={{ color: t.text }}>
                {selectedStudent.fullName}
              </h5>
              <span
                className="rounded-pill px-3 py-1 fw-bold d-inline-block mb-4"
                style={{ background: navyFill, color: navyFillText, fontSize: "11px" }}
              >
                {getGradeDisplay(selectedStudent)}
              </span>

              <div className="text-start">
                {[
                  { icon: Telephone, label: "Phone", value: selectedStudent.phone },
                  { icon: Envelope, label: "Email", value: selectedStudent.email },
                  {
                    icon: Calendar3,
                    label: "Joined",
                    value: formatDate(selectedStudent.joinedDate),
                  },
                  {
                    icon: MortarboardFill,
                    label: "Grade",
                    value: getGradeDisplay(selectedStudent),
                  },
                  { icon: BookFill, label: "Subject", value: selectedStudent.subject },
                ].map((row, i, arr) => (
                  <div
                    key={i}
                    className="d-flex align-items-center gap-3 py-2"
                    style={{
                      borderBottom:
                        i < arr.length - 1 ? `1px solid ${t.border}` : "none",
                    }}
                  >
                    <div
                      className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                      style={{ width: "30px", height: "30px", background: t.surfaceSoft }}
                    >
                      <row.icon size={13} color={COLORS.navy} />
                    </div>
                    <div>
                      <div style={{ fontSize: "10.5px", color: t.textMuted }}>{row.label}</div>
                      <div className="fw-bold" style={{ fontSize: "13px", color: t.text }}>
                        {row.value}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="d-flex gap-2 mt-4">
                <button
                  className="btn rounded-pill fw-bold flex-grow-1 d-flex align-items-center justify-content-center gap-2"
                  style={{
                    background: t.surfaceSoft,
                    color: t.text,
                    border: `1px solid ${t.border}`,
                    fontSize: "13px",
                    padding: "10px",
                  }}
                  onClick={() => handleDeleteStudent(selectedStudent.id)}
                >
                  <Trash size={13} />
                  Remove student
                </button>
                <button
                  className="btn rounded-pill fw-bold flex-grow-1 border-0"
                  style={{
                    background: COLORS.primary,
                    color: COLORS.white,
                    fontSize: "13px",
                    padding: "10px",
                    boxShadow: "0 6px 16px rgba(255,146,4,0.30)",
                  }}
                  onClick={() => setSelectedStudent(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TeacherStudent;