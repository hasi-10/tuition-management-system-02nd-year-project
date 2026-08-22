import React, { useState, useEffect } from "react";
import axios from "axios";
import API from "../../services/api";
import {
  PersonBadge,
  MortarboardFill,
  CalendarWeek,
  Pencil,
  Trash,
  Plus,
  XLg,
  ExclamationTriangle,
  Envelope,
  Telephone,
  Clock,
  CameraFill,
  Google,
} from "react-bootstrap-icons";

import TeacherSidebar from "../../components/Teacher/TeacherSidebar";
import TeacherTopNavbar from "../../components/Teacher/TeacherTopNavbar";
import GradeFilterSelect from "../../components/GradeFilterSelect";
import { formatGradeLabel } from "../../utils/classLevels";
import { teacherPhotoUrl } from "../../utils/fileUrls";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the active tab, "Save changes" and "Add new
// class". Navy is the second accent (avatar, grade chips, edit buttons).
// No blue (#4a90e2), no bootstrap red/green, no black.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

const SUBJECTS = [
  "Mathematics", "Science", "English", "History", "ICT", "Sinhala", "Tamil",
  "Commerce", "Geography", "Buddhism", "Japanese", "Home Science", "Biology",
  "Chemistry", "Physics",
];

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function TeacherMyProfile() {
  const teacherEmail = localStorage.getItem("email");
  const [teacherId, setTeacherId] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("profile"); // profile | grades | schedule

  const [teacherData, setTeacherData] = useState({
    fullName: "",
    email: "",
    phone: "",
    subject: "",
    bio: "",
    profileImage: "",
    googleConnected: false,
    googleEmail: "",
  });
  const [uploadingImage, setUploadingImage] = useState(false);

  const [grades, setGrades] = useState([]);
  const [alBatches, setAlBatches] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(null);

  useEffect(() => {
    loadTeacher();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const googleConnected = params.get("googleConnected");

    if (googleConnected === "true") {
      alert("Google account connected successfully!");
    } else if (googleConnected === "false") {
      alert("Failed to connect Google account. Please try again.");
    }

    if (googleConnected !== null) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const loadTeacher = async () => {
    try {
      setError(null);

      const res = await axios.get(
        `http://localhost:5000/api/teachers/email/${teacherEmail}`
      );

      setTeacherId(res.data._id);

      setTeacherData({
        // Carried so the avatar can be resolved by RECORD — a photo on Google
        // Drive has no local file behind its filename.
        _id: res.data?._id || "",
        profileImageFile: res.data?.profileImageFile || null,
        fullName: res.data?.name || "",
        email: res.data?.email || "",
        phone: res.data?.phone || "",
        subject: res.data?.subject || "",
        bio: res.data?.bio || "",
        profileImage: res.data?.profileImage || "",
        googleConnected: res.data?.googleConnected || false,
        googleEmail: res.data?.googleEmail || "",
      });

      setGrades(res.data?.grades || []);
      setAlBatches(res.data?.alBatches || []);
      setSchedule(res.data?.schedule || []);
    } catch (err) {
      console.error("Error loading teacher:", err);
      setError("Failed to load teacher data. Please try again.");
    }
  };

  const handleSaveProfile = async (scheduleToSave, gradesToSave) => {
    if (!Array.isArray(scheduleToSave)) scheduleToSave = schedule;
    if (!Array.isArray(gradesToSave)) gradesToSave = grades;

    if (!teacherData.fullName.trim()) {
      alert("Please enter your full name");
      return;
    }
    if (!teacherData.email.trim()) {
      alert("Please enter your email");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(teacherData.email)) {
      alert("Please enter a valid email address");
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const payload = {
        name: teacherData.fullName,
        email: teacherData.email,
        phone: teacherData.phone,
        subject: teacherData.subject,
        bio: teacherData.bio,
        profileImage: teacherData.profileImage,
        grades: gradesToSave,
        schedule: scheduleToSave,
      };

      await axios.put(`http://localhost:5000/api/teachers/${teacherId}`, payload);

      alert("Profile updated successfully!");
      await loadTeacher();
    } catch (err) {
      console.error("FULL ERROR:", err);
      console.log("Response:", err.response);
      console.log("Data:", err.response?.data);
      alert(JSON.stringify(err.response?.data || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleConnectGoogle = () => {
    if (!teacherId) return;
    // Full-page navigation, not axios — this must leave the SPA to reach
    // Google's real consent screen.
    window.location.href = `http://localhost:5000/api/teachers/${teacherId}/google/connect`;
  };

  const handleDisconnectGoogle = async () => {
    if (
      !window.confirm(
        "Disconnect your Google account? Your classes will use simulated links until you reconnect."
      )
    )
      return;

    try {
      await axios.post(`http://localhost:5000/api/teachers/${teacherId}/google/disconnect`);
      await loadTeacher();
      alert("Google account disconnected.");
    } catch (err) {
      console.error(err);
      alert("Failed to disconnect Google account.");
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      setUploadingImage(true);

      const formData = new FormData();
      formData.append("profileImage", file);

      // Goes through the shared API instance, not bare axios: the upload route
      // now requires a JWT (it writes the Drive metadata onto this teacher's
      // record), and only this instance attaches one. It also drops the
      // hardcoded localhost, which resolved to the VIEWER's machine.
      const uploadRes = await API.post("/teachers/upload", formData);

      const imageFilename = uploadRes.data.image;

      await axios.put(`http://localhost:5000/api/teachers/${teacherId}`, {
        name: teacherData.fullName,
        email: teacherData.email,
        phone: teacherData.phone,
        subject: teacherData.subject,
        bio: teacherData.bio,
        profileImage: imageFilename,
        grades,
        schedule,
      });

      setTeacherData((prev) => ({ ...prev, profileImage: imageFilename }));
    } catch (err) {
      console.error("Error uploading photo:", err);
      alert("Failed to upload photo. Please try again.");
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  // ---- schedule ----
  const handleAddSchedule = () => {
    const newScheduleItem = {
      id: Date.now().toString(),
      day: "Monday",
      time: "08:00 - 10:00",
      grade: "Grade 6",
      classType: null,
      fee: 1500,
    };
    const updatedSchedule = [...schedule, newScheduleItem];
    setSchedule(updatedSchedule);
    handleSaveProfile(updatedSchedule);
  };

  const handleDeleteSchedule = (item) => {
    if (window.confirm("Are you sure you want to delete this schedule item?")) {
      const itemId = item._id || item.id;
      const updated = schedule.filter((s) => (s._id || s.id) !== itemId);
      setSchedule(updated);
      handleSaveProfile(updated);
    }
  };

  const handleEditSchedule = (item) => {
    setEditingSchedule({ ...item });
    setShowEditModal(true);
  };

  const handleUpdateSchedule = () => {
    if (!editingSchedule) return;

    const updatedSchedule = schedule.map((item) => {
      const itemId = item._id || item.id;
      const editId = editingSchedule._id || editingSchedule.id;
      return itemId === editId ? editingSchedule : item;
    });

    setSchedule(updatedSchedule);
    setShowEditModal(false);
    setEditingSchedule(null);
    handleSaveProfile(updatedSchedule);
  };

  const closeModal = () => {
    setShowEditModal(false);
    setEditingSchedule(null);
  };

  // ---- theme tokens (derived only from navy / orange / white / bg) ----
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

  const navyBtn = { background: COLORS.navy, color: COLORS.white, border: "none" };
  const ghostBtn = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };
  const fieldStyle = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };

  const initials =
    teacherData.fullName
      .split(" ")
      .map((w) => w.charAt(0))
      .join("")
      .slice(0, 2)
      .toUpperCase() || "T";

  const tabs = [
    { key: "profile", label: "Profile info", icon: PersonBadge },
    { key: "grades", label: "Grades", icon: MortarboardFill },
    { key: "schedule", label: "Schedule", icon: CalendarWeek },
  ];

  const sortedSchedule = [...schedule].sort(
    (a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day)
  );

  return (
    <div className="d-flex" style={{ height: "100vh", overflow: "hidden" }}>
      <TeacherSidebar />

      <div
        className="flex-grow-1"
        style={{ height: "100vh", overflowY: "auto", background: t.page }}
      >
        <TeacherTopNavbar title="Teacher profile" />

        <div className="container-fluid p-4">
          {error && (
            <div
              className="rounded-4 px-4 py-3 mb-4 d-flex align-items-center justify-content-between"
              style={{ background: t.surface, border: `1px solid ${t.border}` }}
            >
              <div className="d-flex align-items-center gap-2" style={{ color: t.text, fontSize: "13px" }}>
                <ExclamationTriangle size={15} color={COLORS.navy} />
                {error}
              </div>
              <button
                className="border-0 bg-transparent"
                onClick={() => setError(null)}
                style={{ color: t.textMuted }}
              >
                <XLg size={13} />
              </button>
            </div>
          )}

          <div className="row g-4">
            {/* ================= LEFT: PROFILE SUMMARY CARD ================= */}
            <div className="col-lg-3">
              <div
                className="rounded-4 p-4 text-center"
                style={{ background: t.surface, border: `1px solid ${t.border}` }}
              >
                <div
                  className="position-relative mx-auto mb-3"
                  style={{ width: "72px", height: "72px" }}
                >
                  {teacherPhotoUrl(teacherData) ? (
                    <img
                      src={teacherPhotoUrl(teacherData)}
                      alt="Profile"
                      className="rounded-circle"
                      style={{ width: "72px", height: "72px", objectFit: "cover" }}
                    />
                  ) : (
                    <div
                      className="rounded-circle d-flex align-items-center justify-content-center"
                      style={{
                        width: "72px",
                        height: "72px",
                        background: COLORS.navy,
                        color: COLORS.white,
                        fontSize: "22px",
                        fontWeight: 700,
                      }}
                    >
                      {initials}
                    </div>
                  )}

                  <label
                    htmlFor="teacher-profile-image-input"
                    className="d-flex align-items-center justify-content-center rounded-circle position-absolute"
                    style={{
                      width: "26px",
                      height: "26px",
                      right: "-2px",
                      bottom: "-2px",
                      background: COLORS.primary,
                      color: COLORS.white,
                      border: `2px solid ${t.surface}`,
                      cursor: uploadingImage ? "not-allowed" : "pointer",
                      opacity: uploadingImage ? 0.7 : 1,
                    }}
                    title="Change photo"
                  >
                    <CameraFill size={11} />
                  </label>
                  <input
                    id="teacher-profile-image-input"
                    type="file"
                    accept="image/png, image/jpeg, image/jpg"
                    className="d-none"
                    disabled={uploadingImage}
                    onChange={handleImageUpload}
                  />
                </div>
                {uploadingImage && (
                  <div className="mb-2" style={{ fontSize: "11px", color: t.textMuted }}>
                    Uploading photo...
                  </div>
                )}

                <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                  {teacherData.fullName || "Your name"}
                </h6>

                {teacherData.subject && (
                  <span
                    className="d-inline-block rounded-pill px-3 py-1 fw-bold mb-3"
                    style={{
                      background: "rgba(255,146,4,0.15)",
                      color: COLORS.primary,
                      fontSize: "11px",
                    }}
                  >
                    {teacherData.subject}
                  </span>
                )}

                <div className="text-start mt-2">
                  <div
                    className="d-flex align-items-center gap-2 py-2"
                    style={{ borderBottom: `1px solid ${t.border}` }}
                  >
                    <Envelope size={13} color={COLORS.navy} />
                    <span className="text-truncate" style={{ fontSize: "11.5px", color: t.textMuted }}>
                      {teacherData.email || "-"}
                    </span>
                  </div>
                  <div className="d-flex align-items-center gap-2 py-2">
                    <Telephone size={13} color={COLORS.navy} />
                    <span style={{ fontSize: "11.5px", color: t.textMuted }}>
                      {teacherData.phone || "-"}
                    </span>
                  </div>
                </div>

                <div className="row g-2 mt-2">
                  <div className="col-6">
                    <div className="rounded-4 py-2" style={{ background: t.surfaceSoft }}>
                      <div className="fw-bold" style={{ fontSize: "16px", color: t.text }}>
                        {grades.length + alBatches.length}
                      </div>
                      <div style={{ fontSize: "9.5px", color: t.textMuted }}>Grades</div>
                    </div>
                  </div>
                  <div className="col-6">
                    <div className="rounded-4 py-2" style={{ background: t.surfaceSoft }}>
                      <div className="fw-bold" style={{ fontSize: "16px", color: t.text }}>
                        {schedule.length}
                      </div>
                      <div style={{ fontSize: "9.5px", color: t.textMuted }}>Classes/wk</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ================= RIGHT: TABS + CONTENT ================= */}
            <div className="col-lg-9">
              <div className="d-flex flex-wrap gap-2 mb-3">
                {tabs.map((tab) => {
                  const active = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                      style={{ fontSize: "13px", padding: "8px 18px", ...(active ? primaryBtn : ghostBtn) }}
                      onClick={() => setActiveTab(tab.key)}
                    >
                      <tab.icon size={13} />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* ---- GOOGLE CALENDAR CONNECTION ---- */}
              <div
                className="rounded-4 p-4 mb-3 d-flex justify-content-between align-items-center flex-wrap gap-3"
                style={{ background: t.surface, border: `1px solid ${t.border}` }}
              >
                <div className="d-flex align-items-center gap-3">
                  <div
                    className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                    style={{ width: "40px", height: "40px", background: t.surfaceSoft }}
                  >
                    <Google size={17} color={COLORS.navy} />
                  </div>
                  <div>
                    <div className="fw-bold" style={{ fontSize: "13.5px", color: t.text }}>
                      Google Account
                    </div>
                    {teacherData.googleConnected ? (
                      <small className="fw-bold d-flex align-items-center gap-1" style={{ color: "#16a34a" }}>
                        ✓ Google Connected
                        <span className="fw-normal" style={{ color: t.textMuted }}>
                          ({teacherData.googleEmail})
                        </span>
                      </small>
                    ) : (
                      <small style={{ color: t.textMuted }}>
                        Connect your Google account to allow calendar access
                      </small>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn rounded-pill fw-bold border-0"
                  style={{
                    ...(teacherData.googleConnected ? ghostBtn : primaryBtn),
                    fontSize: "12.5px",
                    padding: "9px 18px",
                  }}
                  onClick={teacherData.googleConnected ? handleDisconnectGoogle : handleConnectGoogle}
                >
                  {teacherData.googleConnected ? "Disconnect" : "Connect Google Account"}
                </button>
              </div>

              {/* ---- PROFILE INFO TAB ---- */}
              {activeTab === "profile" && (
                <div
                  className="rounded-4 p-4"
                  style={{ background: t.surface, border: `1px solid ${t.border}` }}
                >
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                        Full name
                      </label>
                      <input
                        type="text"
                        className="form-control rounded-pill"
                        value={teacherData.fullName}
                        onChange={(e) => setTeacherData({ ...teacherData, fullName: e.target.value })}
                        style={fieldStyle}
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                        Email
                      </label>
                      <input
                        type="email"
                        className="form-control rounded-pill"
                        value={teacherData.email}
                        onChange={(e) => setTeacherData({ ...teacherData, email: e.target.value })}
                        style={fieldStyle}
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                        Phone number
                      </label>
                      <input
                        type="text"
                        className="form-control rounded-pill"
                        value={teacherData.phone}
                        onChange={(e) => setTeacherData({ ...teacherData, phone: e.target.value })}
                        style={fieldStyle}
                      />
                    </div>

                    <div className="col-md-6">
                      <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                        Subject
                      </label>
                      <select
                        className="form-select rounded-pill"
                        value={teacherData.subject}
                        onChange={(e) => setTeacherData({ ...teacherData, subject: e.target.value })}
                        style={fieldStyle}
                      >
                        <option value="">Select subject</option>
                        {SUBJECTS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-12">
                      <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                        About / bio
                      </label>
                      <textarea
                        rows="4"
                        className="form-control rounded-4"
                        value={teacherData.bio}
                        onChange={(e) => setTeacherData({ ...teacherData, bio: e.target.value })}
                        style={fieldStyle}
                      />
                    </div>
                  </div>

                  <div className="text-end mt-4">
                    <button
                      type="button"
                      className="btn rounded-pill fw-bold border-0 px-4"
                      style={primaryBtn}
                      onClick={() => handleSaveProfile()}
                      disabled={loading}
                    >
                      {loading ? "Saving..." : "Save changes"}
                    </button>
                  </div>
                </div>
              )}

              {/* ---- GRADES TAB ---- */}
              {activeTab === "grades" && (
                <div
                  className="rounded-4 p-4"
                  style={{ background: t.surface, border: `1px solid ${t.border}` }}
                >
                  {grades.length === 0 && alBatches.length === 0 ? (
                    <p style={{ color: t.textFaint, fontSize: "13px" }} className="mb-0">
                      No grades added yet.
                    </p>
                  ) : (
                    <div className="row g-2">
                      {grades.map((grade, index) => (
                        <div className="col-6 col-md-4 col-lg-3" key={`ol-${index}`}>
                          <div
                            className="d-flex align-items-center gap-2 rounded-4 p-3 h-100"
                            style={{ background: t.surfaceSoft }}
                          >
                            <div
                              className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                              style={{ width: "32px", height: "32px", background: COLORS.navy }}
                            >
                              <MortarboardFill size={14} color={COLORS.white} />
                            </div>
                            <span
                              className="fw-bold text-truncate"
                              style={{ fontSize: "13.5px", color: t.text }}
                            >
                              {formatGradeLabel(grade)}
                            </span>
                          </div>
                        </div>
                      ))}
                      {alBatches.map((batch, index) => (
                        <div className="col-6 col-md-4 col-lg-3" key={`al-${index}`}>
                          <div
                            className="d-flex align-items-center gap-2 rounded-4 p-3 h-100"
                            style={{ background: t.surfaceSoft }}
                          >
                            <div
                              className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                              style={{ width: "32px", height: "32px", background: COLORS.navy }}
                            >
                              <MortarboardFill size={14} color={COLORS.white} />
                            </div>
                            <span
                              className="fw-bold text-truncate"
                              style={{ fontSize: "13.5px", color: t.text }}
                              title={`${batch.batchYear} A/L Batch — ${(batch.classTypes || []).join(", ")}`}
                            >
                              {batch.batchYear} A/L Batch
                              {batch.classTypes?.length ? ` (${batch.classTypes.join(", ")})` : ""}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ---- SCHEDULE TAB ---- */}
              {activeTab === "schedule" && (
                <div
                  className="rounded-4 p-4"
                  style={{ background: t.surface, border: `1px solid ${t.border}` }}
                >
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <span style={{ fontSize: "13px", color: t.textMuted }}>
                      {schedule.length === 0
                        ? "No classes scheduled"
                        : `${schedule.length} ${schedule.length === 1 ? "class" : "classes"} scheduled this week`}
                    </span>
                    <button
                      type="button"
                      className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                      style={{ ...primaryBtn, fontSize: "13px", padding: "9px 18px" }}
                      onClick={handleAddSchedule}
                    >
                      <Plus size={14} />
                      Add new class
                    </button>
                  </div>

                  {schedule.length === 0 ? (
                    <div
                      className="text-center py-4 rounded-4"
                      style={{ background: t.surfaceSoft, color: t.textFaint, fontSize: "13px" }}
                    >
                      No classes added yet.
                    </div>
                  ) : (
                    <div className="row g-3">
                      {sortedSchedule.map((item, index) => (
                        <div className="col-md-6 col-lg-4" key={item._id || item.id || index}>
                          <div
                            className="rounded-4 p-3 h-100 d-flex flex-column"
                            style={{ background: t.surfaceSoft, transition: "transform 0.15s ease, box-shadow 0.15s ease" }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.transform = "translateY(-3px)";
                              e.currentTarget.style.boxShadow = "0 10px 24px rgba(0,24,69,0.10)";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.transform = "translateY(0)";
                              e.currentTarget.style.boxShadow = "none";
                            }}
                          >
                            <div className="d-flex justify-content-between align-items-center mb-3">
                              <span
                                className="rounded-pill px-3 py-1 fw-bold"
                                style={{ background: COLORS.navy, color: COLORS.white, fontSize: "11px" }}
                              >
                                {item.day}
                              </span>
                              <span className="fw-bold" style={{ fontSize: "15px", color: COLORS.primary }}>
                                Rs. {item.fee}
                              </span>
                            </div>

                            <div className="d-flex align-items-center gap-2 mb-2">
                              <Clock size={13} color={t.textMuted} />
                              <span style={{ fontSize: "13px", color: t.text }}>{item.time}</span>
                            </div>

                            <div className="d-flex align-items-center gap-2 mb-3">
                              <MortarboardFill size={13} color={t.textMuted} />
                              <span style={{ fontSize: "13px", color: t.textMuted }}>
                                {item.classType ? `${item.grade} – ${item.classType}` : item.grade}
                              </span>
                            </div>

                            <div className="d-flex gap-2 mt-auto">
                              <button
                                type="button"
                                className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center justify-content-center gap-1 flex-grow-1"
                                style={{ ...navyBtn, fontSize: "12px", padding: "7px 0" }}
                                onClick={() => handleEditSchedule(item)}
                              >
                                <Pencil size={12} />
                                Edit
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm rounded-pill fw-bold d-flex align-items-center justify-content-center gap-1 flex-grow-1"
                                style={{ ...ghostBtn, fontSize: "12px", padding: "7px 0" }}
                                onClick={() => handleDeleteSchedule(item)}
                              >
                                <Trash size={12} />
                                Delete
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ================= EDIT SCHEDULE MODAL ================= */}
      {showEditModal && editingSchedule && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeModal();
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
              background: COLORS.white,
              width: "100%",
              maxWidth: "440px",
              boxShadow: "0 20px 50px rgba(0,24,69,0.25)",
              overflow: "hidden",
            }}
          >
            <div
              className="d-flex justify-content-between align-items-center px-4 py-3"
              style={{ borderBottom: `1px solid ${t.border}` }}
            >
              <h6 className="fw-bold mb-0" style={{ color: t.text }}>
                Edit class schedule
              </h6>
              <button
                onClick={closeModal}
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

            <div className="p-4">
              <div className="mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                  Day
                </label>
                <select
                  className="form-select rounded-pill"
                  value={editingSchedule.day}
                  onChange={(e) => setEditingSchedule({ ...editingSchedule, day: e.target.value })}
                  style={fieldStyle}
                >
                  {DAYS.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div className="mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                  Time
                </label>
                <input
                  type="text"
                  className="form-control rounded-pill"
                  value={editingSchedule.time}
                  onChange={(e) => setEditingSchedule({ ...editingSchedule, time: e.target.value })}
                  style={fieldStyle}
                />
              </div>

              <div className="mb-3">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                  Grade
                </label>
                <GradeFilterSelect
                  value={editingSchedule.grade}
                  onChange={(g) => setEditingSchedule({ ...editingSchedule, grade: g, classType: "" })}
                  classType={editingSchedule.classType}
                  onClassTypeChange={(c) => setEditingSchedule({ ...editingSchedule, classType: c })}
                  format="label"
                  placeholder="Select grade"
                  className="form-select rounded-pill mb-2"
                  style={fieldStyle}
                />
              </div>

              <div className="mb-4">
                <label className="fw-bold mb-2 d-block" style={{ fontSize: "13px", color: t.text }}>
                  Fee
                </label>
                <input
                  type="number"
                  className="form-control rounded-pill"
                  value={editingSchedule.fee}
                  onChange={(e) =>
                    setEditingSchedule({ ...editingSchedule, fee: Number(e.target.value) })
                  }
                  style={fieldStyle}
                />
              </div>

              <div className="d-flex gap-2">
                <button
                  className="btn rounded-pill fw-bold border-0 flex-grow-1"
                  style={primaryBtn}
                  onClick={handleUpdateSchedule}
                >
                  Update
                </button>
                <button
                  className="btn rounded-pill fw-bold flex-grow-1"
                  style={ghostBtn}
                  onClick={closeModal}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TeacherMyProfile;