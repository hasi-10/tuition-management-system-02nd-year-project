import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  Bell,
  ChevronDown,
  MortarboardFill,
  EnvelopeFill,
  TelephoneFill,
  Calendar3,
  Clock,
  ArrowLeft,
  CalendarWeekFill,
} from "react-bootstrap-icons";
import profile from "../assets/profile.png";
import API from "../services/api";
import { teacherClassBadges, formatClassLabel } from "../utils/classLevels";
import { teacherPhotoUrl } from "../utils/fileUrls";

const COLORS = {
  primary: "#FF9204",
  primaryDark: "#E67E00",
  navy: "#001845",
  navy2: "#0a2a63",
  green: "#16a34a",
};

function Teachers() {
  const navigate = useNavigate();
  const location = useLocation();
  const { state } = location;

  const [teacherData, setTeacherData] = useState(null);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  // Set if the stored profile image 404s, so the initial avatar is used
  // instead of a broken image.
  const [avatarBroken, setAvatarBroken] = useState(false);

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

  // ---- theme tokens ----
  const t = {
    page: darkMode ? "#050d22" : "linear-gradient(145deg,#F4F6FB 0%,#eef2f7 100%)",
    surface: darkMode ? "#0b1b3d" : "#FFFFFF",
    surfaceSoft: darkMode ? "rgba(255,255,255,0.05)" : "#F8FAFC",
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.09)",
    borderStrong: darkMode ? "rgba(255,255,255,0.16)" : "rgba(0,24,69,0.14)",
    text: darkMode ? "#eef3ff" : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "#64748b",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "#94a3b8",
  };

  // Handle case when no teacher data is available
  if (!state?.teacherId) {
    return (
      <div className="container text-center mt-5">
        <h2>No teacher selected</h2>
        <button
          className="btn mt-3 rounded-pill fw-bold border-0 px-4 py-2"
          style={{ background: COLORS.primary, color: "#fff" }}
          onClick={() => navigate("/allteachers")}
        >
          Back to Teachers
        </button>
      </div>
    );
  }

  const teacherInitial = (teacherData?.name || "T").charAt(0).toUpperCase();

  // Was rendering teacherData.grades raw, which is why chips could read just
  // "7" or "6" — the stored array mixes "Grade 8" with bare numbers — and why
  // the A/L batches this teacher runs never showed at all.
  const classBadges = teacherClassBadges(teacherData);

  return (
    <div className="container-fluid p-0" style={{ background: t.page, minHeight: "100vh" }}>
      {/* Top Navbar */}
      <div
        className="px-5 py-3 d-flex justify-content-between align-items-center"
        style={{ background: t.surface, color: t.text, borderBottom: `1px solid ${t.border}` }}
      >
        <h2 className="fw-bold mb-0" style={{ color: t.text }}>Teacher Profile</h2>

        <div className="d-flex align-items-center">
          <div className="d-flex align-items-center justify-content-center me-4" style={{ width: 42, height: 42, borderRadius: 12, background: t.surfaceSoft, border: `1px solid ${t.border}` }}>
            <Bell size={19} color={t.text} />
          </div>

          <img
            src={profile}
            alt="profile"
            style={{ width: 46, height: 46, borderRadius: "50%", objectFit: "cover" }}
          />

          <div className="ms-3" style={{ cursor: "pointer" }} onClick={() => navigate("/studentprofile")}>
            <h6 className="mb-0 fw-bold" style={{ color: t.text }}>User</h6>
            <small style={{ color: t.textMuted }}>Student</small>
          </div>

          <ChevronDown className="ms-3" color={t.text} />
        </div>
      </div>

      {/* Content */}
      <div className="container-fluid px-4 px-lg-5 py-4">
        {/* HERO PROFILE
            Two panels side by side: a soft avatar panel on the left and the
            teacher's details on the right, replacing the previous navy banner
            with an avatar overlapping it. */}
        <div
          className="rounded-4 mb-4 overflow-hidden"
          style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: "0 14px 34px rgba(0,24,69,.10)" }}
        >
          <div className="d-flex flex-column flex-md-row">
            {/* ---- avatar panel ---- */}
            <div
              className="position-relative d-flex align-items-center justify-content-center flex-shrink-0"
              style={{
                background: darkMode
                  ? "rgba(255,255,255,0.04)"
                  : "linear-gradient(160deg,#eef2f9 0%,#e6ecf6 100%)",
                padding: "30px 30px 56px",
                minWidth: 250,
                borderRight: `1px solid ${t.border}`,
              }}
            >
              {/* The stored photo is a filename (or a Drive record), never a
                  URL, so utils/fileUrls resolves it. Falls back to the initial
                  avatar when there is no photo or the file is missing, so a
                  broken image never shows. */}
              {/* Square avatar that fills the panel. aspectRatio keeps it a
                  true square at any width, and objectFit: cover fills that
                  square without distorting a portrait or landscape photo. */}
              {teacherPhotoUrl(teacherData) && !avatarBroken ? (
                <img
                  src={teacherPhotoUrl(teacherData)}
                  alt={teacherData?.name || "Teacher"}
                  onError={() => setAvatarBroken(true)}
                  style={{
                    width: "100%", maxWidth: 190, aspectRatio: "1 / 1",
                    borderRadius: 18, objectFit: "cover",
                    border: `5px solid ${t.surface}`, boxShadow: "0 12px 26px rgba(0,24,69,.16)",
                  }}
                />
              ) : (
                <div
                  className="d-flex align-items-center justify-content-center"
                  style={{
                    width: "100%", maxWidth: 190, aspectRatio: "1 / 1",
                    borderRadius: 18,
                    background: `linear-gradient(135deg, ${COLORS.primary}, ${COLORS.primaryDark})`,
                    color: "#fff", fontSize: 64, fontWeight: 900,
                    border: `5px solid ${t.surface}`, boxShadow: "0 12px 26px rgba(255,146,4,.28)",
                  }}
                >
                  {teacherInitial}
                </div>
              )}

              {/* subject badge, anchored to the panel like the reference */}
              <span
                className="position-absolute d-inline-flex align-items-center gap-2 fw-bold"
                style={{
                  bottom: 22, left: 20,
                  background: COLORS.navy, color: "#fff",
                  fontSize: 11.5, padding: "6px 14px", borderRadius: 999,
                  boxShadow: "0 6px 16px rgba(0,24,69,.28)", whiteSpace: "nowrap",
                }}
              >
                <MortarboardFill size={12} color={COLORS.primary} />
                {teacherData?.subject || "Subject"} Teacher
              </span>
            </div>

            {/* ---- details ---- */}
            <div className="flex-grow-1" style={{ padding: "30px 32px" }}>
              <h1 className="fw-bold mb-0" style={{ fontSize: 27, letterSpacing: "-.02em", color: t.text }}>
                {teacherData?.name || "Teacher Name"}
              </h1>

              <span
                className="d-inline-flex align-items-center gap-2 mt-2"
                style={{ background: "rgba(255,146,4,.12)", color: COLORS.primaryDark, fontSize: 13, fontWeight: 800, padding: "5px 14px", borderRadius: 999 }}
              >
                <MortarboardFill size={14} /> {teacherData?.subject || "Subject"}
              </span>

              {/* contact */}
              <div className="d-flex gap-2 flex-wrap mt-3">
                <span className="d-inline-flex align-items-center gap-2" style={{ background: t.surface, border: `1px solid ${t.borderStrong}`, borderRadius: 999, padding: "9px 16px", fontSize: 12.5, fontWeight: 600, color: t.text }}>
                  <EnvelopeFill size={13} color={COLORS.primary} /> {teacherData?.email || "email@example.com"}
                </span>
                <span className="d-inline-flex align-items-center gap-2" style={{ background: t.surface, border: `1px solid ${t.borderStrong}`, borderRadius: 999, padding: "9px 16px", fontSize: 12.5, fontWeight: 600, color: t.text }}>
                  <TelephoneFill size={13} color={COLORS.primary} /> {teacherData?.phone || "Phone Number"}
                </span>
              </div>

              {/* teaches — O/L grades AND A/L batches, both properly labelled */}
              {classBadges.length > 0 && (
                <div className="d-flex gap-2 flex-wrap align-items-center mt-4 pt-3" style={{ borderTop: `1px solid ${t.border}` }}>
                  <span style={{ fontSize: 11, fontWeight: 800, color: t.textMuted, textTransform: "uppercase", letterSpacing: ".05em", marginRight: 4 }}>
                    Teaches
                  </span>
                  {classBadges.map((label) => (
                    <span
                      key={label}
                      className="d-inline-flex align-items-center gap-2"
                      style={{ background: t.surfaceSoft, border: `1px solid ${t.borderStrong}`, borderRadius: 999, padding: "8px 16px", fontSize: 12.5, fontWeight: 700, color: t.text }}
                    >
                      <MortarboardFill size={12} color={COLORS.primary} /> {label}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* SCHEDULE */}
        <div className="d-flex align-items-center gap-2 mb-3" style={{ marginLeft: 2 }}>
          <div className="d-flex align-items-center justify-content-center" style={{ width: 36, height: 36, borderRadius: 11, background: "rgba(255,146,4,.14)", color: COLORS.primary }}>
            <CalendarWeekFill size={18} />
          </div>
          <h2 className="fw-bold mb-0" style={{ fontSize: 18, letterSpacing: "-.01em", color: t.text }}>Weekly Class Schedule</h2>
          {courses.length > 0 && (
            <span className="rounded-pill" style={{ fontSize: 12, fontWeight: 700, color: t.textMuted, background: t.surface, border: `1px solid ${t.border}`, padding: "3px 11px" }}>
              {courses.length} class{courses.length !== 1 ? "es" : ""}
            </span>
          )}
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border" role="status" style={{ color: COLORS.primary }}>
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
        ) : courses.length === 0 ? (
          <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
            <Calendar3 size={34} color={t.textFaint} className="mb-3" />
            <h6 className="fw-bold mb-0" style={{ color: t.text }}>No courses available</h6>
          </div>
        ) : (
          <div className="row g-3">
            {courses.map((item) => (
              <div className="col-lg-6" key={item._id}>
                <div className="rounded-4 h-100 d-flex align-items-center gap-4" style={{ background: t.surface, border: `1px solid ${t.border}`, padding: "18px 20px", boxShadow: "0 6px 20px rgba(0,24,69,.05)" }}>
                  {/* day tile */}
                  <div className="d-flex flex-column align-items-center justify-content-center flex-shrink-0" style={{ width: 60, height: 64, borderRadius: 14, background: `linear-gradient(135deg, ${COLORS.navy}, ${COLORS.navy2})`, color: "#fff" }}>
                    <div style={{ fontSize: 15, fontWeight: 900, lineHeight: 1 }}>{(item.day || "").slice(0, 3).toUpperCase() || "DAY"}</div>
                    <div style={{ fontSize: 9, opacity: 0.7, textTransform: "uppercase", letterSpacing: ".06em", marginTop: 3 }}>Day</div>
                  </div>

                  {/* info */}
                  <div className="flex-grow-1" style={{ minWidth: 0 }}>
                    <div className="fw-bold d-flex align-items-center gap-2" style={{ fontSize: 15, color: t.text }}>
                      <Clock size={15} color={COLORS.green} /> {item.startTime || "Start"} - {item.endTime || "End"}
                    </div>
                    <div className="d-flex align-items-center gap-2 mt-2" style={{ fontSize: 12, color: t.textMuted, fontWeight: 600 }}>
                      {/* Course.grade holds some doubled values ("Grade Grade 8");
                          formatGradeLabel collapses them for display. */}
                      <MortarboardFill size={12} color={t.textFaint} />{" "}
                      {item.grade ? formatClassLabel(item.grade, item.classType) : "N/A"}
                    </div>
                  </div>

                  {/* fee */}
                  <div className="text-end flex-shrink-0">
                    <div className="fw-bold" style={{ fontSize: 17, color: t.text }}>Rs. {item.monthlyFee || "0"}.00</div>
                    <div style={{ fontSize: 10.5, color: t.textMuted, fontWeight: 700 }}>/ month</div>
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
                  </div>
                  */}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Back Button */}
        <div className="text-end mt-4">
          <button
            className="btn rounded-pill fw-bold px-5 d-inline-flex align-items-center gap-2"
            onClick={() => navigate(-1)}
            style={{ background: t.surface, color: t.text, border: `1.5px solid ${t.borderStrong}` }}
          >
            <ArrowLeft size={15} /> Back
          </button>
        </div>
      </div>
    </div>
  );
}

export default Teachers;