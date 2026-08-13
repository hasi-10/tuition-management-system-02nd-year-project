import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import API from "../../services/api";

import {
  PersonBadgeFill,
  BookFill,
  ShieldLockFill,
  CameraFill,
} from "react-bootstrap-icons";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import GradeMultiPicker from "../../components/GradeMultiPicker";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single primary action ("Save teacher"). Navy
// is the real second accent — section icon circles, grade toggle chips,
// Cancel button. No black buttons, no bootstrap blue, no emoji headers.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function AdminAddTeacher() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  const [teacher, setTeacher] = useState({
    fullName: "",
    dob: "",
    nic: "",
    phone: "",
    email: "",
    address: "",
    subject: "",
    grades: [],
    alBatches: [],
    password: "",
    profileImage: null,
  });

  const [saving, setSaving] = useState(false);

  const handleChange = (e) => {
    setTeacher({
      ...teacher,
      [e.target.name]: e.target.value,
    });
  };

  const handleSave = async () => {
    if (!teacher.fullName) {
      alert("Please enter the teacher's full name.");
      return;
    }
    if (!teacher.email) {
      alert("Please enter the teacher's email.");
      return;
    }
    if (!teacher.subject) {
      alert("Please select a subject.");
      return;
    }
    if (teacher.grades.length === 0 && teacher.alBatches.length === 0) {
      alert("Please select at least one grade or A/L batch.");
      return;
    }
    if (!teacher.password) {
      alert("Please enter a password.");
      return;
    }

    try {
      setSaving(true);
      await API.post("/auth/create-teacher", {
        name: teacher.fullName,
        email: teacher.email,
        phone: teacher.phone,
        password: teacher.password,
        subject: teacher.subject,
        grades: teacher.grades,
        alBatches: teacher.alBatches,
        dob: teacher.dob,
        nic: teacher.nic,
        address: teacher.address,
      });

      alert("Teacher added successfully!");
      navigate("/adminteachers");
    } catch (err) {
      alert(err.response?.data?.message || "Failed to create teacher");
    } finally {
      setSaving(false);
    }
  };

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

  const fieldStyle = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };
  const primaryBtn = {
    background: COLORS.primary,
    color: COLORS.white,
    border: "none",
    boxShadow: "0 6px 16px rgba(255,146,4,0.30)",
  };
  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };

  const SectionHeader = ({ icon: Icon, title, subtitle }) => (
    <div className="d-flex align-items-center gap-2 mb-4">
      <div
        className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
        style={{ width: "36px", height: "36px", background: t.surfaceSoft }}
      >
        <Icon size={16} color={COLORS.navy} />
      </div>
      <div>
        <h6 className="fw-bold mb-0" style={{ color: t.text }}>
          {title}
        </h6>
        {subtitle && (
          <small style={{ color: t.textMuted, fontSize: "12px" }}>
            {subtitle}
          </small>
        )}
      </div>
    </div>
  );

  const textField = (label, name, type = "text", placeholder = "") => (
    <div className="col-md-6 mb-3">
      <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
        {label}
      </label>
      <input
        type={type}
        className="form-control rounded-pill"
        name={name}
        value={teacher[name]}
        onChange={handleChange}
        placeholder={placeholder}
        style={fieldStyle}
      />
    </div>
  );

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />

        <div className="col-lg-9 col-xl-10" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar title="Add teacher" subtitle="Register a new teacher" />

          <div className="container-fluid p-4">
            <div className="rounded-4 p-4 p-md-5" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
              {/* ================= PERSONAL INFORMATION ================= */}
              <SectionHeader
                icon={PersonBadgeFill}
                title="Personal information"
                subtitle="Basic details about the teacher"
              />

              <div className="row">
                {/* Profile picture */}
                <div className="col-12 text-center mb-5">
                  <img
                    src={
                      teacher.profileImage
                        ? URL.createObjectURL(teacher.profileImage)
                        : "https://cdn-icons-png.flaticon.com/512/3135/3135715.png"
                    }
                    alt="Profile"
                    className="rounded-circle"
                    width="120"
                    height="120"
                    style={{ objectFit: "cover", border: `3px solid ${COLORS.navy}` }}
                  />

                  <div className="mt-3">
                    <label
                      className="btn rounded-pill fw-bold d-inline-flex align-items-center gap-2"
                      style={{ ...ghostBtn, fontSize: "13px", padding: "9px 20px", cursor: "pointer" }}
                    >
                      <CameraFill size={14} />
                      Upload photo
                      <input
                        type="file"
                        accept="image/*"
                        className="d-none"
                        onChange={(e) =>
                          setTeacher({
                            ...teacher,
                            profileImage: e.target.files[0],
                          })
                        }
                      />
                    </label>
                  </div>
                </div>

                {textField("Full name", "fullName")}
                {textField("Date of birth", "dob", "date")}
                {textField("NIC", "nic")}
                {textField("Phone number", "phone")}
                {textField("Email address", "email", "email")}
                {textField("Address", "address")}
              </div>

              <hr className="my-5" style={{ borderColor: t.border }} />

              {/* ================= TEACHING INFORMATION ================= */}
              <SectionHeader icon={BookFill} title="Teaching information" subtitle="Subject and grades to teach" />

              <div className="row">
                {textField("Subject", "subject", "text", "Enter subject")}

                <div className="col-12 mb-3">
                  <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                    Grades &amp; A/L batches
                  </label>
                  <GradeMultiPicker
                    grades={teacher.grades}
                    onGradesChange={(grades) => setTeacher({ ...teacher, grades })}
                    alBatches={teacher.alBatches}
                    onALBatchesChange={(alBatches) => setTeacher({ ...teacher, alBatches })}
                    activeStyle={{ background: COLORS.navy, color: COLORS.white, border: "none" }}
                    inactiveStyle={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` }}
                  />
                </div>
              </div>

              <hr className="my-5" style={{ borderColor: t.border }} />

              {/* ================= LOGIN INFORMATION ================= */}
              <SectionHeader
                icon={ShieldLockFill}
                title="Login information"
                subtitle="Credentials the teacher will use to sign in"
              />

              <div className="row">
                <div className="col-md-6 mb-3">
                  <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                    Password
                  </label>
                  <input
                    type="password"
                    className="form-control rounded-pill"
                    name="password"
                    value={teacher.password}
                    onChange={handleChange}
                    placeholder="Enter temporary password"
                    style={fieldStyle}
                  />
                  <small style={{ color: t.textFaint, fontSize: "11.5px" }}>
                    Teacher will use the email address and this password to log in.
                  </small>
                </div>
              </div>

              <hr className="my-5" style={{ borderColor: t.border }} />

              {/* ================= BUTTONS ================= */}
              <div className="d-flex justify-content-end gap-3">
                <button
                  type="button"
                  className="fw-bold rounded-pill"
                  style={{ ...ghostBtn, fontSize: "14px", padding: "10px 28px", minWidth: "120px" }}
                  onClick={() => navigate("/adminteachers")}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="fw-bold rounded-pill border-0"
                  style={{ ...primaryBtn, fontSize: "14px", padding: "10px 32px", minWidth: "160px" }}
                  onClick={handleSave}
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save teacher"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminAddTeacher;