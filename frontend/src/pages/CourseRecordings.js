import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import {
  PlayCircleFill,
  PlayFill,
  EyeFill,
  Calendar3,
  CheckCircleFill,
  CollectionPlayFill,
  CameraReelsFill,
  LockFill,
  ArrowLeft,
  Search,
  ClockHistory,
  PersonCircle,
  MortarboardFill,
  SortDown,
} from "react-bootstrap-icons";

import StudentSidebar from "../components/StudentSlidebar";
import StudentTopBar from "../components/StudentTopBar";
import API from "../services/api";

// ---- Brand tokens (matches MyCourses.js / O'Guru UI) ----
const BRAND = {
  primary: "#FF9204",
  primaryDark: "#E67E00",
  primarySoft: "rgba(255, 146, 4, 0.1)",
  navy: "#001845",
  navySoft: "rgba(0, 24, 69, 0.05)",
  bg: "#F8FAFC",
  white: "#FFFFFF",
  success: "#10b981",
};

// brand-aligned button / progress gradients (orange primary)
const WATCH_GRAD = "linear-gradient(135deg,#FF9204,#E67E00)";
const BAR_GRAD = "linear-gradient(90deg,#FF9204,#ffb64d)";
const BAR_GREY = "linear-gradient(90deg,#94a3b8,#cbd5e1)";

const FILTERS = [
  { key: "All", label: "All" },
  { key: "Theory", label: "Theory" },
  { key: "Revision", label: "Revision" },
  { key: "Paper Class", label: "Paper" },
];

// thumbnail fallback — YouTube's always-available static thumbnail URL scheme
const thumbnailFor = (r) => r.youtubeThumbnail || `https://i.ytimg.com/vi/${r.youtubeVideoId}/hqdefault.jpg`;

const CSS = `
  @keyframes crFade { from { opacity: 0 } to { opacity: 1 } }
  .cr-lift { transition: transform .16s ease, box-shadow .16s ease; }
  .cr-lift:hover { transform: translateY(-3px); box-shadow: 0 16px 34px rgba(0,24,69,.14); }
  .cr-btn { transition: transform .16s ease, filter .16s ease; }
  .cr-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.04); }
  .cr-play { transition: transform .16s ease; }
  .cr-rec:hover .cr-play { transform: scale(1.06); }
  .cr-filter { transition: background .15s ease, color .15s ease, border-color .15s ease; }
  .cr-search:focus { border-color: ${BRAND.primary} !important; box-shadow: 0 0 0 3px rgba(255,146,4,.15) !important; }
  .cr-crumb:hover { color: ${BRAND.primary} !important; }
  /* StudentTopBar draws its own border-bottom, which sits awkwardly close
     to the breadcrumb + hero card right below it on this page — drop it
     here so the two sections read as one smooth header instead of a
     visibly seamed/broken strip. */
  .og-topbar { border-bottom: none !important; padding-bottom: 4px !important; }
`;

function CourseRecordings() {
  const navigate = useNavigate();
  const location = useLocation();
  const studentId = localStorage.getItem("userId");

  // the clicked course's identity, passed from MyCourses.js
  const course = location.state || null;

  const [recordings, setRecordings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [sort, setSort] = useState("Newest");

  const [darkMode, setDarkMode] = useState(false);
  const [formData, setFormData] = useState({ fullName: "", profileImage: "" });

  useEffect(() => {
    setDarkMode(localStorage.getItem("theme") === "dark");
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const email = localStorage.getItem("email");
      const res = await API.get(`/auth/profile/${email}`);
      setFormData(res.data.data);
    } catch (err) {
      console.log(err);
    }
  };

  useEffect(() => {
    if (!course) return;
    loadRecordings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadRecordings = async () => {
    setLoading(true);
    try {
      // Through the shared API instance so the JWT is attached — the
      // recordings routes now identify the student from the token rather
      // than a studentId query param.
      const res = await API.get("/recordings/course", {
        params: {
          subject: course.subject,
          grade: course.grade,
          classType: course.classType || "",
          studentId,
        },
      });
      setRecordings(res.data?.recordings || []);
    } catch (err) {
      console.log(err);
      setRecordings([]);
    } finally {
      setLoading(false);
    }
  };

  const handleWatch = async (recording) => {
    if (recording.viewsRemaining <= 0) return;
    try {
      const res = await API.post(`/recordings/${recording._id}/watch`, {
        studentId,
      });

      setRecordings((list) =>
        list.map((r) =>
          r._id === recording._id
            ? { ...r, viewCount: res.data.viewCount, viewsRemaining: res.data.viewsRemaining }
            : r
        )
      );

      window.open(res.data.videoUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      if (err.response?.status === 403) {
        alert(err.response.data?.message || "You've used all your views for this recording.");
        loadRecordings();
      } else {
        console.log(err);
        alert("Unable to open this recording right now. Please try again.");
      }
    }
  };

  // ---- derived: search + filter + sort (course-scoped list only) ----
  const visible = recordings
    .filter((r) => !search.trim() || r.title?.toLowerCase().includes(search.trim().toLowerCase()))
    .filter((r) => filter === "All" || r.classType === filter)
    .sort((a, b) => {
      const da = new Date(a.classDate || a.uploadedAt).getTime();
      const db = new Date(b.classDate || b.uploadedAt).getTime();
      return sort === "Newest" ? db - da : da - db;
    });

  // ---- stats for THIS course only (brand-aligned gradients) ----
  const stats = [
    { icon: <CameraReelsFill size={26} />, value: String(recordings.length), label: "Total Recordings", subLabel: "For this course", grad: "linear-gradient(135deg,#FF9204,#ffb64d)" },
    { icon: <CheckCircleFill size={26} />, value: String(recordings.filter((r) => r.uploadStatus === "READY").length), label: "Ready to Watch", subLabel: "Available now", grad: "linear-gradient(135deg,#0d9488,#2dd4bf)" },
    { icon: <EyeFill size={26} />, value: String(recordings.reduce((sum, r) => sum + (r.viewCount || 0), 0)), label: "Total Views Used", subLabel: "Across this course", grad: "linear-gradient(135deg,#001845,#0a2a63)" },
  ];

  if (!course) {
    return (
      <div className="d-flex" style={{ minHeight: "100vh", background: BRAND.bg }}>
        <style>{CSS}</style>
        <StudentSidebar />
        <div className="flex-grow-1" style={{ minHeight: "100vh" }}>
          <div className="px-5">
            <StudentTopBar darkMode={darkMode} student={formData} title="Course Recordings" subtitle="No course selected" />
          </div>
          <div className="d-flex align-items-center justify-content-center flex-column" style={{ minHeight: "calc(100vh - 100px)" }}>
            <MortarboardFill size={40} color={BRAND.primary} />
            <h5 className="fw-bold mt-3" style={{ color: BRAND.navy }}>No course selected</h5>
            <p style={{ color: "rgba(0,24,69,.6)", fontSize: 14 }}>Please open recordings from a course card in My Courses.</p>
            <button
              className="cr-btn d-inline-flex align-items-center gap-2"
              style={{ background: BRAND.primary, color: "#fff", border: "none", borderRadius: 999, padding: "11px 26px", fontWeight: 700, fontSize: 13.5, cursor: "pointer" }}
              onClick={() => navigate("/mycourses")}
            >
              <ArrowLeft size={16} /> Back to My Courses
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="d-flex" style={{ minHeight: "100vh", background: BRAND.bg }}>
      <style>{CSS}</style>
      <StudentSidebar />

      <div className="flex-grow-1" style={{ minHeight: "100vh", overflowY: "auto" }}>
        <div className="px-5">
          <StudentTopBar
            darkMode={darkMode}
            student={formData}
            title="Course Recordings"
            subtitle={`${course.subject} · ${course.grade}${course.classType ? ` · ${course.classType}` : ""}`}
          />
        </div>

        {/* ===================== COURSE HEADER (light) ===================== */}
        <div className="px-4 px-lg-5 pt-4">
          {/* breadcrumb */}
          <div
            className="cr-crumb d-inline-flex align-items-center gap-2 mb-2"
            style={{ fontSize: 12.5, fontWeight: 600, color: "rgba(0,24,69,.55)", cursor: "pointer" }}
            onClick={() => navigate("/mycourses")}
          >
            <ArrowLeft size={14} /> My Courses
            <span style={{ color: "rgba(0,24,69,.4)" }}>/</span>
            <span style={{ color: BRAND.navy, fontWeight: 800 }}>Course Recordings</span>
          </div>

          {/* light hero card with orange accent edge */}
          <div
            className="rounded-4 position-relative d-flex align-items-center gap-3 flex-wrap"
            style={{ background: "#fff", border: "1px solid rgba(0,24,69,.09)", boxShadow: "0 8px 24px rgba(0,24,69,.06)", overflow: "hidden", padding: "22px 26px" }}
          >
            <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: "linear-gradient(180deg,#FF9204,#ffb64d)" }} />

            <div
              className="d-grid flex-shrink-0"
              style={{ width: 60, height: 60, borderRadius: 17, background: "linear-gradient(135deg,#FF9204,#ffb64d)", placeItems: "center", boxShadow: "0 10px 22px rgba(255,146,4,.28)" }}
            >
              <MortarboardFill size={28} color="#fff" />
            </div>

            <div>
              <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: "1.1px", textTransform: "uppercase", color: "rgba(0,24,69,.4)" }}>
                Course Recordings
              </div>
              <h2 className="fw-bold mb-0" style={{ fontSize: 27, letterSpacing: "-.02em", color: BRAND.navy }}>{course.subject}</h2>
            </div>

            <div className="d-flex align-items-center gap-2 flex-wrap ms-auto">
              <span className="d-inline-flex align-items-center gap-2" style={{ fontSize: 12.5, fontWeight: 700, borderRadius: 999, padding: "7px 14px", background: BRAND.navySoft, color: BRAND.navy, border: "1px solid rgba(0,24,69,.09)" }}>
                <Calendar3 size={13} style={{ opacity: 0.7 }} />
                {course.grade}
              </span>

              {course.classType && (
                <span className="d-inline-flex align-items-center gap-2" style={{ fontSize: 12.5, fontWeight: 700, borderRadius: 999, padding: "7px 14px", background: BRAND.primary, color: "#fff", boxShadow: "0 6px 14px rgba(255,146,4,.3)" }}>
                  <CollectionPlayFill size={12} />
                  {course.classType}
                </span>
              )}

              <span className="d-inline-flex align-items-center gap-2" style={{ fontSize: 12.5, fontWeight: 700, borderRadius: 999, padding: "7px 14px", background: BRAND.navySoft, color: BRAND.navy, border: "1px solid rgba(0,24,69,.09)" }}>
                <PersonCircle size={13} style={{ opacity: 0.7 }} />
                {course.teacherName || "—"}
              </span>
            </div>
          </div>
        </div>

        {/* page content */}
        <div className="container-fluid p-4" style={{ background: BRAND.bg, minHeight: "calc(100vh - 140px)" }}>
          {/* stats */}
          <div className="row g-3 mb-4">
            {stats.map((stat, i) => (
              <div key={i} className="col-md-4">
                <div className="rounded-4 p-4 h-100 d-flex justify-content-between align-items-start" style={{ background: "#fff", border: "1px solid rgba(0,24,69,.08)", boxShadow: "0 6px 20px rgba(0,24,69,.05)" }}>
                  <div>
                    <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: "-.03em", lineHeight: 1, color: BRAND.navy }}>{stat.value}</div>
                    <div className="fw-bold" style={{ fontSize: 13.5, color: BRAND.navy, marginTop: 8 }}>{stat.label}</div>
                    <div style={{ fontSize: 12, color: "rgba(0,24,69,.6)", marginTop: 2 }}>{stat.subLabel}</div>
                  </div>
                  <div className="d-grid" style={{ width: 54, height: 54, borderRadius: 15, background: stat.grad, color: "#fff", placeItems: "center" }}>
                    {stat.icon}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* recordings panel */}
          <div className="rounded-4 p-4" style={{ background: "#fff", border: "1px solid rgba(0,24,69,.08)", boxShadow: "0 8px 24px rgba(0,24,69,.05)" }}>
            {/* toolbar: search + filter + sort */}
            <div className="d-flex flex-wrap align-items-center gap-3 mb-4">
              <div className="cr-search d-flex align-items-center gap-2 flex-grow-1" style={{ minWidth: 220, background: BRAND.navySoft, border: "1px solid rgba(0,24,69,.1)", borderRadius: 999, padding: "9px 16px" }}>
                <Search size={14} color="rgba(0,24,69,.5)" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search recordings by title..."
                  style={{ border: "none", outline: "none", background: "transparent", flex: 1, fontSize: 13.5, color: BRAND.navy }}
                />
              </div>

              <div className="d-flex align-items-center gap-2 flex-wrap">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    className="cr-filter"
                    onClick={() => setFilter(f.key)}
                    style={{
                      border: `1px solid ${filter === f.key ? BRAND.primary : "rgba(0,24,69,.14)"}`,
                      background: filter === f.key ? BRAND.primary : "transparent",
                      color: filter === f.key ? "#fff" : BRAND.navy,
                      borderRadius: 999,
                      padding: "8px 16px",
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="d-flex align-items-center gap-2" style={{ border: "1px solid rgba(0,24,69,.14)", borderRadius: 999, padding: "6px 10px 6px 14px", background: "#fff" }}>
                <SortDown size={14} color={BRAND.navy} />
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  style={{ border: "none", outline: "none", background: "transparent", fontSize: 12.5, fontWeight: 700, color: BRAND.navy, cursor: "pointer" }}
                >
                  <option value="Newest">Newest first</option>
                  <option value="Oldest">Oldest first</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="text-center py-5" style={{ color: "rgba(0,24,69,.5)" }}>Loading recordings...</div>
            ) : visible.length === 0 ? (
              <div className="text-center py-5" style={{ animation: "crFade .2s ease" }}>
                <CollectionPlayFill size={42} style={{ color: "rgba(0,24,69,.3)", marginBottom: 12 }} />
                <h6 className="fw-bold mb-1" style={{ color: BRAND.navy }}>
                  {recordings.length === 0 ? "No recordings available yet" : "No recordings match your search/filter"}
                </h6>
                <p className="mb-0" style={{ fontSize: 13, color: "rgba(0,24,69,.6)" }}>
                  {recordings.length === 0 ? "Recordings your teacher uploads for this course will show up here." : "Try a different search term or filter."}
                </p>
              </div>
            ) : (
              <div className="row g-4">
                {visible.map((recording) => {
                  const locked = recording.viewsRemaining <= 0;
                  const pct = Math.min(100, ((recording.viewCount || 0) / (recording.maxViews || 3)) * 100);
                  return (
                    <div key={recording._id} className="col-md-6 col-lg-4">
                      <div className="cr-rec cr-lift rounded-4 h-100 d-flex flex-column" style={{ background: "#fff", border: "1px solid rgba(0,24,69,.08)", overflow: "hidden", boxShadow: "0 4px 14px rgba(0,24,69,.04)" }}>
                        {/* thumbnail */}
                        <div
                          style={{ height: 168, position: "relative", background: BRAND.navy, cursor: locked ? "not-allowed" : "pointer" }}
                          onClick={() => !locked && handleWatch(recording)}
                        >
                          <img
                            src={thumbnailFor(recording)}
                            alt={recording.title}
                            style={{ width: "100%", height: "100%", objectFit: "cover", opacity: locked ? 0.45 : 1 }}
                            onError={(e) => { e.currentTarget.style.display = "none"; }}
                          />
                          <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 50% 40%, transparent, rgba(0,0,0,.22))" }} />
                          <span
                            className="d-flex align-items-center gap-1"
                            style={{ position: "absolute", top: 12, right: 12, zIndex: 1, background: locked ? "rgba(229,38,47,.92)" : "rgba(0,0,0,.6)", color: "#fff", fontSize: 11.5, fontWeight: 700, borderRadius: 999, padding: "5px 11px" }}
                          >
                            {locked ? <LockFill size={12} /> : <EyeFill size={12} />}
                            {recording.viewsRemaining} view{recording.viewsRemaining !== 1 ? "s" : ""} left
                          </span>
                          <div className="cr-play d-grid" style={{ width: 60, height: 60, borderRadius: "50%", background: locked ? "rgba(255,255,255,.35)" : "rgba(255,255,255,.92)", placeItems: "center", position: "absolute", top: "50%", left: "50%", transform: "translate(-50%,-50%)", zIndex: 1, boxShadow: "0 8px 24px rgba(0,0,0,.25)" }}>
                            {locked ? <LockFill size={24} color="rgba(0,24,69,.5)" /> : <PlayFill size={30} color={BRAND.navy} style={{ marginLeft: 3 }} />}
                          </div>
                        </div>

                        {/* body */}
                        <div className="p-3 flex-grow-1">
                          <div className="fw-bold" style={{ fontSize: 16, color: BRAND.navy }}>{recording.title}</div>
                          {recording.lessonNumber && (
                            <div style={{ fontSize: 12, color: "rgba(0,24,69,.55)", fontWeight: 600 }}>Lesson {recording.lessonNumber}</div>
                          )}
                          <div className="fw-bold" style={{ fontSize: 13, color: BRAND.primaryDark, marginTop: 4 }}>{recording.teacherName || course.teacherName}</div>

                          <div className="d-flex align-items-center gap-2 flex-wrap mt-2">
                            <span style={{ fontSize: 11, fontWeight: 700, background: BRAND.navySoft, color: BRAND.navy, borderRadius: 999, padding: "3px 10px" }}>{recording.subject}</span>
                            <span style={{ fontSize: 11, fontWeight: 700, background: BRAND.navySoft, color: BRAND.navy, borderRadius: 999, padding: "3px 10px" }}>
                              {recording.classType ? `${recording.grade} – ${recording.classType}` : recording.grade}
                            </span>
                          </div>

                          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2" style={{ fontSize: 12, color: "rgba(0,24,69,.6)", fontWeight: 500, marginTop: 12 }}>
                            <span className="d-inline-flex align-items-center gap-1"><Calendar3 size={12} />{new Date(recording.uploadedAt).toLocaleDateString()}</span>
                            {recording.duration && (
                              <span className="d-inline-flex align-items-center gap-1"><ClockHistory size={12} />{recording.duration}</span>
                            )}
                          </div>

                          <div className="d-flex justify-content-between align-items-center" style={{ fontSize: 11.5, color: "rgba(0,24,69,.6)", fontWeight: 600, marginTop: 10 }}>
                            <span>Watched {recording.viewCount}/{recording.maxViews || 3}</span>
                          </div>
                          <div style={{ height: 6, borderRadius: 999, background: "#F1F1F4", overflow: "hidden", marginTop: 6 }}>
                            <div style={{ height: "100%", width: `${pct}%`, borderRadius: 999, background: locked ? BAR_GREY : BAR_GRAD }} />
                          </div>
                        </div>

                        {/* footer */}
                        <div className="p-3 pt-0">
                          <button
                            className="cr-btn w-100 d-inline-flex align-items-center justify-content-center gap-2"
                            disabled={locked}
                            onClick={() => handleWatch(recording)}
                            style={{
                              border: locked ? "1px solid rgba(0,24,69,.1)" : "none",
                              borderRadius: 12, padding: 11, fontWeight: 800, fontSize: 14,
                              background: locked ? "#F5F5F8" : WATCH_GRAD,
                              color: locked ? "rgba(0,24,69,.4)" : "#fff",
                              boxShadow: locked ? "none" : "0 8px 18px rgba(255,146,4,.32)",
                              cursor: locked ? "not-allowed" : "pointer",
                            }}
                          >
                            {locked ? <LockFill size={15} /> : <PlayCircleFill size={16} />}
                            {locked ? "Recording Locked" : "Watch"}
                          </button>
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
    </div>
  );
}

export default CourseRecordings;