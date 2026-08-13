import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import API from "../../services/api";

import {
  PersonBadgeFill,
  BookFill,
  ShieldLockFill,
  CameraFill,
  Check2,
} from "react-bootstrap-icons";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import GradeMultiPicker from "../../components/GradeMultiPicker";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the current step in the stepper and the single
// primary action ("Next" / "Save teacher"). Navy is the real second
// accent — completed steps, section icon, grade toggle chips, Back
// button. No black buttons, no bootstrap blue, no emoji headers.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

// Every selected grade/batch needs a complete schedule row before it can
// become a real bookable Course — otherwise the teacher would silently not
// show up on the student Payment page (no day/time/fee to show or match on).
const allSchedulesComplete = (gradeSchedules) =>
  gradeSchedules.every((s) => s.day && s.startTime && s.endTime && s.monthlyFee);

const STEPS = [
  { key: "personal", label: "Personal", icon: PersonBadgeFill },
  { key: "teaching", label: "Teaching", icon: BookFill },
  { key: "login", label: "Login", icon: ShieldLockFill },
];

function AdminAddTeacher() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);
  const [step, setStep] = useState(0);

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
    gradeSchedules: [],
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

  const validateStep = (targetStep) => {
    if (targetStep === 0) {
      if (!teacher.fullName) {
        alert("Please enter the teacher's full name.");
        return false;
      }
      if (!teacher.email) {
        alert("Please enter the teacher's email.");
        return false;
      }
    }
    if (targetStep === 1) {
      if (!teacher.subject) {
        alert("Please select a subject.");
        return false;
      }
      if (teacher.grades.length === 0 && teacher.alBatches.length === 0) {
        alert("Please select at least one grade or A/L batch.");
        return false;
      }
      if (!allSchedulesComplete(teacher.gradeSchedules)) {
        alert("Please fill in the day, start time, end time and fee for every selected grade/batch.");
        return false;
      }
    }
    return true;
  };

  const goNext = () => {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const goBack = () => {
    setStep((s) => Math.max(s - 1, 0));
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
    if (!allSchedulesComplete(teacher.gradeSchedules)) {
      alert("Please fill in the day, start time, end time and fee for every selected grade/batch.");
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
        gradeSchedules: teacher.gradeSchedules,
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
            <div
              className="rounded-4 p-4 p-md-5 mx-auto"
              style={{ background: t.surface, border: `1px solid ${t.border}`, maxWidth: "760px" }}
            >
              {/* ================= STEPPER ================= */}
              <div className="d-flex align-items-center mb-5">
                {STEPS.map((s, i) => {
                  const done = i < step;
                  const active = i === step;
                  return (
                    <React.Fragment key={s.key}>
                      <div className="d-flex flex-column align-items-center" style={{ flex: "0 0 auto" }}>
                        <div
                          className="rounded-circle d-flex align-items-center justify-content-center fw-bold"
                          style={{
                            width: "36px",
                            height: "36px",
                            fontSize: "13px",
                            background: done ? COLORS.navy : active ? COLORS.primary : t.surfaceSoft,
                            color: done || active ? COLORS.white : t.textFaint,
                            border: done || active ? "none" : `1px solid ${t.border}`,
                          }}
                        >
                          {done ? <Check2 size={15} /> : i + 1}
                        </div>
                        <div
                          className="fw-bold mt-2"
                          style={{ fontSize: "11px", color: done || active ? t.text : t.textFaint }}
                        >
                          {s.label}
                        </div>
                      </div>
                      {i < STEPS.length - 1 && (
                        <div
                          className="flex-grow-1"
                          style={{ height: "2px", marginBottom: "22px", background: done ? COLORS.navy : t.border }}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>

              {/* ================= STEP 1: PERSONAL ================= */}
              {step === 0 && (
                <div>
                  <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                    Personal information
                  </h6>
                  <small style={{ color: t.textMuted, fontSize: "12px" }}>
                    Basic details about the teacher
                  </small>

                  <div className="row mt-4">
                    <div className="col-12 text-center mb-5">
                      <img
                        src={
                          teacher.profileImage
                            ? URL.createObjectURL(teacher.profileImage)
                            : "https://cdn-icons-png.flaticon.com/512/3135/3135715.png"
                        }
                        alt="Profile"
                        className="rounded-circle"
                        width="110"
                        height="110"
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
                </div>
              )}

              {/* ================= STEP 2: TEACHING ================= */}
              {step === 1 && (
                <div>
                  <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                    Teaching information
                  </h6>
                  <small style={{ color: t.textMuted, fontSize: "12px" }}>
                    Subject and grades to teach
                  </small>

                  <div className="row mt-4">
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
                        gradeSchedules={teacher.gradeSchedules}
                        onGradeSchedulesChange={(gradeSchedules) => setTeacher({ ...teacher, gradeSchedules })}
                        activeStyle={{ background: COLORS.navy, color: COLORS.white, border: "none" }}
                        inactiveStyle={{ background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* ================= STEP 3: LOGIN ================= */}
              {step === 2 && (
                <div>
                  <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                    Login information
                  </h6>
                  <small style={{ color: t.textMuted, fontSize: "12px" }}>
                    Credentials the teacher will use to sign in
                  </small>

                  <div className="row mt-4">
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
                </div>
              )}

              {/* ================= NAVIGATION ================= */}
              <hr className="my-5" style={{ borderColor: t.border }} />

              <div className="d-flex justify-content-between">
                {step === 0 ? (
                  <button
                    type="button"
                    className="fw-bold rounded-pill"
                    style={{ ...ghostBtn, fontSize: "14px", padding: "10px 28px", minWidth: "120px" }}
                    onClick={() => navigate("/adminteachers")}
                  >
                    Cancel
                  </button>
                ) : (
                  <button
                    type="button"
                    className="fw-bold rounded-pill"
                    style={{ ...ghostBtn, fontSize: "14px", padding: "10px 28px", minWidth: "120px" }}
                    onClick={goBack}
                  >
                    Back
                  </button>
                )}

                {step < STEPS.length - 1 ? (
                  <button
                    type="button"
                    className="fw-bold rounded-pill border-0"
                    style={{ ...primaryBtn, fontSize: "14px", padding: "10px 32px", minWidth: "180px" }}
                    onClick={goNext}
                  >
                    Next: {STEPS[step + 1].label} info
                  </button>
                ) : (
                  <button
                    type="button"
                    className="fw-bold rounded-pill border-0"
                    style={{ ...primaryBtn, fontSize: "14px", padding: "10px 32px", minWidth: "160px" }}
                    onClick={handleSave}
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Save teacher"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminAddTeacher;