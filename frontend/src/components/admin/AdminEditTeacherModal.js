import React, { useState, useEffect } from "react";
import axios from "axios";
import API from "../../services/api";
import {
  XLg,
  PersonBadgeFill,
  BookFill,
  CameraFill,
} from "react-bootstrap-icons";
import GradeMultiPicker from "../GradeMultiPicker";
import { teacherPhotoUrl } from "../../utils/fileUrls";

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

function AdminEditTeacherModal({ teacherId, darkMode, onClose, onUpdated }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [newImageFile, setNewImageFile] = useState(null);
  const [teacher, setTeacher] = useState({
    name: "",
    dob: "",
    nic: "",
    phone: "",
    email: "",
    address: "",
    subject: "",
    grades: [],
    alBatches: [],
    gradeSchedules: [],
    profileImage: "",
  });

  useEffect(() => {
    const loadTeacher = async () => {
      try {
        const [res, coursesRes] = await Promise.all([
          axios.get(`http://localhost:5000/api/teachers/${teacherId}`),
          axios.get(`http://localhost:5000/api/courses/teacher/${teacherId}`),
        ]);

        const grades = res.data.grades || [];
        const alBatches = res.data.alBatches || [];
        const courses = coursesRes.data || [];

        const findCourse = (grade, classType) =>
          courses.find((c) => c.grade === grade && (c.classType || null) === (classType || null));

        const toScheduleEntry = (grade, classType) => {
          const course = findCourse(grade, classType);
          return {
            grade,
            classType,
            day: course?.day || "",
            startTime: course?.startTime || "",
            endTime: course?.endTime || "",
            monthlyFee: course?.monthlyFee ?? "",
          };
        };

        const gradeSchedules = [
          ...grades.map((g) => toScheduleEntry(`Grade ${g}`, null)),
          ...alBatches.flatMap((b) =>
            (b.classTypes || []).map((ct) => toScheduleEntry(`${b.batchYear} A/L Batch`, ct))
          ),
        ];

        setTeacher({
          name: res.data.name || "",
          dob: res.data.dob || "",
          nic: res.data.nic || "",
          phone: res.data.phone || "",
          email: res.data.email || "",
          address: res.data.address || "",
          subject: res.data.subject || "",
          grades,
          alBatches,
          gradeSchedules,
          profileImage: res.data.profileImage || "",
        });
      } catch (err) {
        console.log(err);
        alert("Failed to load teacher details.");
        onClose();
      } finally {
        setLoading(false);
      }
    };
    loadTeacher();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teacherId]);

  const handleChange = (e) => {
    setTeacher({ ...teacher, [e.target.name]: e.target.value });
  };

  const handleSave = async () => {
    if (!teacher.name) {
      alert("Please enter the teacher's full name.");
      return;
    }
    if (!teacher.email) {
      alert("Please enter the teacher's email.");
      return;
    }
    if (!allSchedulesComplete(teacher.gradeSchedules)) {
      alert("Please fill in the day, start time, end time and fee for every selected grade/batch.");
      return;
    }

    setSaving(true);
    try {
      let profileImage = teacher.profileImage;

      if (newImageFile) {
        const formData = new FormData();
        formData.append("profileImage", newImageFile);
        // teacherId is required here: an admin is uploading on someone else's
        // behalf, so the route cannot infer the target from the token as it
        // does for a teacher editing their own profile. Sent through the shared
        // API instance, which attaches the admin's JWT.
        formData.append("teacherId", teacherId);
        const uploadRes = await API.post("/teachers/upload", formData);
        profileImage = uploadRes.data.image;
      }

      await axios.put(`http://localhost:5000/api/teachers/${teacherId}`, {
        name: teacher.name,
        email: teacher.email,
        phone: teacher.phone,
        subject: teacher.subject,
        grades: teacher.grades,
        alBatches: teacher.alBatches,
        gradeSchedules: teacher.gradeSchedules,
        dob: teacher.dob,
        nic: teacher.nic,
        address: teacher.address,
        profileImage,
      });

      await onUpdated();
      onClose();
    } catch (err) {
      console.log(err);
      alert("Failed to save teacher.");
    } finally {
      setSaving(false);
    }
  };

  // ---- theme tokens (derived only from navy / orange / white / bg) ----
  const t = {
    surface: darkMode ? COLORS.navy : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.06)" : COLORS.bg,
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.10)",
    text: darkMode ? COLORS.white : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
  };

  const fieldStyle = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };
  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };

  const SectionHeader = ({ icon: Icon, title }) => (
    <div className="d-flex align-items-center gap-2 mb-3">
      <div
        className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
        style={{ width: "32px", height: "32px", background: t.surfaceSoft }}
      >
        <Icon size={14} color={COLORS.navy} />
      </div>
      <h6 className="fw-bold mb-0" style={{ color: t.text }}>
        {title}
      </h6>
    </div>
  );

  const imageSrc =
    (newImageFile ? URL.createObjectURL(newImageFile) : teacherPhotoUrl(teacher)) ||
    "https://cdn-icons-png.flaticon.com/512/3135/3135715.png";

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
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
          background: t.surface,
          width: "100%",
          maxWidth: "620px",
          maxHeight: "88vh",
          overflowY: "auto",
          boxShadow: "0 20px 50px rgba(0,24,69,0.25)",
        }}
      >
        <div
          className="d-flex justify-content-between align-items-center px-4 py-3"
          style={{ borderBottom: `1px solid ${t.border}`, position: "sticky", top: 0, background: t.surface, zIndex: 1 }}
        >
          <h6 className="fw-bold mb-0" style={{ color: t.text }}>
            Edit teacher
          </h6>
          <button
            onClick={onClose}
            className="d-flex align-items-center justify-content-center border-0"
            style={{ width: "30px", height: "30px", borderRadius: "50%", background: t.surfaceSoft, color: t.text }}
          >
            <XLg size={13} />
          </button>
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border" role="status" style={{ color: COLORS.navy, width: "2rem", height: "2rem" }}>
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
        ) : (
          <div className="p-4">
            <div className="text-center mb-4">
              <img
                src={imageSrc}
                alt="Profile"
                className="rounded-circle"
                width="96"
                height="96"
                style={{ objectFit: "cover", border: `3px solid ${COLORS.primary}` }}
              />
              <div className="mt-2">
                <label
                  className="btn rounded-pill fw-bold d-inline-flex align-items-center gap-2"
                  style={{ ...ghostBtn, fontSize: "12px", padding: "7px 16px", cursor: "pointer" }}
                >
                  <CameraFill size={13} />
                  Change photo
                  <input
                    type="file"
                    accept="image/*"
                    className="d-none"
                    onChange={(e) => setNewImageFile(e.target.files[0])}
                  />
                </label>
              </div>
            </div>

            <SectionHeader icon={PersonBadgeFill} title="Personal information" />
            <div className="row mb-3">
              <div className="col-md-6 mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "12.5px", color: t.text }}>
                  Full name
                </label>
                <input
                  type="text"
                  className="form-control rounded-pill"
                  name="name"
                  value={teacher.name}
                  onChange={handleChange}
                  style={fieldStyle}
                />
              </div>
              <div className="col-md-6 mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "12.5px", color: t.text }}>
                  Date of birth
                </label>
                <input
                  type="date"
                  className="form-control rounded-pill"
                  name="dob"
                  value={teacher.dob}
                  onChange={handleChange}
                  style={fieldStyle}
                />
              </div>
              <div className="col-md-6 mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "12.5px", color: t.text }}>
                  NIC
                </label>
                <input
                  type="text"
                  className="form-control rounded-pill"
                  name="nic"
                  value={teacher.nic}
                  onChange={handleChange}
                  style={fieldStyle}
                />
              </div>
              <div className="col-md-6 mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "12.5px", color: t.text }}>
                  Phone number
                </label>
                <input
                  type="text"
                  className="form-control rounded-pill"
                  name="phone"
                  value={teacher.phone}
                  onChange={handleChange}
                  style={fieldStyle}
                />
              </div>
              <div className="col-md-6 mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "12.5px", color: t.text }}>
                  Email address
                </label>
                <input
                  type="email"
                  className="form-control rounded-pill"
                  name="email"
                  value={teacher.email}
                  onChange={handleChange}
                  style={fieldStyle}
                />
              </div>
              <div className="col-md-6 mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "12.5px", color: t.text }}>
                  Address
                </label>
                <input
                  type="text"
                  className="form-control rounded-pill"
                  name="address"
                  value={teacher.address}
                  onChange={handleChange}
                  style={fieldStyle}
                />
              </div>
            </div>

            <SectionHeader icon={BookFill} title="Teaching information" />
            <div className="mb-4">
              <div className="mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "12.5px", color: t.text }}>
                  Subject
                </label>
                <input
                  type="text"
                  className="form-control rounded-pill"
                  name="subject"
                  value={teacher.subject}
                  onChange={handleChange}
                  style={fieldStyle}
                />
              </div>
              <label className="fw-bold mb-2 d-block" style={{ fontSize: "12.5px", color: t.text }}>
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
                chipStyle={{ fontSize: "11.5px", padding: "7px 14px" }}
              />
            </div>

            <div className="d-flex gap-2">
              <button
                className="btn rounded-pill fw-bold flex-grow-1"
                style={{ ...ghostBtn, fontSize: "13px", padding: "10px" }}
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                className="btn rounded-pill fw-bold border-0 flex-grow-1"
                style={{ background: COLORS.primary, color: COLORS.white, fontSize: "13px", padding: "10px" }}
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? "Saving..." : "Save changes"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminEditTeacherModal;
