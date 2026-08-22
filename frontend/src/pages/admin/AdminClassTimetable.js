import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import {
  MortarboardFill,
  JournalBookmarkFill,
  CashStack,
  PencilSquare,
  ChevronRight,
  ChevronDown,
  ArrowLeft,
  Search,
  PeopleFill,
  ExclamationTriangleFill,
} from "react-bootstrap-icons";
import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import AdminEditTeacherModal from "../../components/admin/AdminEditTeacherModal";
import { formatGradeLabel } from "../../utils/classLevels";
import { teacherPhotoUrl } from "../../utils/fileUrls";
// Brand palette — navy / orange / white / bg.
const COLORS = {
  primary: "#FF9204",
  primaryLight: "#ffa93a",
  navy: "#001845",
  navy2: "#0a2a63",
  bg: "#F5F7FB",
  white: "#FFFFFF",
  green: "#16a34a",
};
const DAY_ORDER = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
// subtle per-name accent (small dot / soft tint only)
const ACCENTS = ["#4f46e5", "#0284c7", "#0d9488", "#d97706", "#db2777", "#7c3aed", "#0ea5b7"];
const colorFor = (str) => {
  let hash = 0;
  for (let i = 0; i < (str || "").length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return ACCENTS[Math.abs(hash) % ACCENTS.length];
};
const getInitials = (name) => {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || "").join("") || "?";
};
const formatTime = (time) => {
  if (!time || !time.includes(":")) return time || "—";
  const [h, m] = time.split(":").map(Number);
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${period}`;
};
const toMinutes = (time) => {
  if (!time || !time.includes(":")) return 0;
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};
const isALGrade = (grade) => (grade || "").toUpperCase().includes("A/L");
const formatFee = (fee) => `Rs. ${Number(fee || 0).toLocaleString()}`;
const CSS = `
  .tt-lift { transition: transform .16s ease, box-shadow .16s ease, border-color .16s ease; }
  .tt-lift:hover { transform: translateY(-3px); }
  .tt-row { transition: background .12s ease; }
  .tt-back:hover { color: ${COLORS.primary} !important; }
  .tt-tcard:hover .tt-view { color: ${COLORS.primary} !important; }
  .tt-edit { transition: background .15s ease, color .15s ease, border-color .15s ease; }
  .tt-edit:hover { background: ${COLORS.navy} !important; color: #fff !important; border-color: ${COLORS.navy} !important; }
`;
function AdminClassTimetable() {
  const [darkMode, setDarkMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [classes, setClasses] = useState([]);
  const [teacherDirectory, setTeacherDirectory] = useState([]); // every real Teacher document — the same list Manage Teachers shows
  const [activeTeacher, setActiveTeacher] = useState(null); // null = teacher grid
  const [editingTeacherId, setEditingTeacherId] = useState(null); // set = Edit teacher modal open
  // detail-view filters
  const [gradeF, setGradeF] = useState("");
  const [classTypeF, setClassTypeF] = useState("");
  const [dayF, setDayF] = useState("");
  const [search, setSearch] = useState("");
  // teacher-grid search — by Teacher Name or Subject
  const [gridSearch, setGridSearch] = useState("");
  useEffect(() => {
    setDarkMode(localStorage.getItem("theme") === "dark");
    loadTimetable();
  }, []);
  // Read the schedule that Teacher Management already saved — each Course is
  // one recurring weekly slot (day + time + fee + grade + class type). This
  // page only VISUALISES that data; it never creates a second schedule.
  // The teacher list itself comes from GET /api/teachers — the exact same
  // call Manage Teachers makes — so every real teacher shows up here, not
  // just ones who happen to have a scheduled Course yet.
  const loadTimetable = async () => {
    setLoading(true);
    setError("");
    try {
      const [coursesRes, teachersRes] = await Promise.all([
        axios.get("http://localhost:5000/api/courses"),
        axios.get("http://localhost:5000/api/teachers"),
      ]);
      const courses = Array.isArray(coursesRes.data) ? coursesRes.data : [];
      const teachers = Array.isArray(teachersRes.data) ? teachersRes.data : [];
      setTeacherDirectory(teachers);
      setClasses(
        courses.map((c) => ({
          id: c._id,
          teacherId: c.teacherId,
          teacher: c.teacherName,
          subject: c.subject,
          // Normalised once here rather than at each render site, so the
          // table cells, the "All grades" filter options and the filter
          // comparison all use the same value. Course.grade holds doubled
          // values like "Grade Grade 8" for some rows; formatGradeLabel
          // collapses them and leaves A/L batch labels untouched.
          grade: formatGradeLabel(c.grade),
          classType: c.classType || null,
          day: c.day,
          startTime: c.startTime,
          endTime: c.endTime,
          fee: c.monthlyFee ?? 0,
          // Course only stores isActive (boolean) — there is no separate
          // status string, so it's derived here rather than duplicated.
          status: c.isActive === false ? "Inactive" : "Active",
        }))
      );
    } catch (err) {
      console.log(err);
      setError("Unable to load the class timetable right now. Please try again.");
      setClasses([]);
      setTeacherDirectory([]);
    } finally {
      setLoading(false);
    }
  };
  const openTeacher = (teacher) => {
    setActiveTeacher(teacher);
    setGradeF("");
    setClassTypeF("");
    setDayF("");
    setSearch("");
  };
  // "Edit Schedule" opens the exact same "Edit teacher" modal Manage
  // Teachers uses (Schedule & fee section included) — the schedule is
  // actually maintained there, this page only ever reads it (Requirement
  // 6/11: no separate timetable data, no schema changes). Saving inside
  // that modal calls loadTimetable() below, so this page reflects the
  // change immediately without a page reload.
  const goEditSchedule = (row) => {
    if (!row.teacherId) return;
    setEditingTeacherId(row.teacherId);
  };
  // ---- one card per real teacher (every Teacher document, not just ones
  // with a scheduled Course yet) — Requirement 2/3/5: this list, and its
  // count, always matches Manage Teachers exactly, since both read the
  // same unfiltered GET /api/teachers. Schedule count/subjects are then
  // filled in from classes (Course data) by teacherId; a teacher with no
  // Course yet still gets a card, just with 0 schedules and their own
  // declared subject as a fallback. ----
  const teacherCards = useMemo(() => {
    return teacherDirectory
      .map((tr) => {
        const theirClasses = classes.filter((c) => c.teacherId === tr._id);
        const subjects = new Set(theirClasses.map((c) => c.subject).filter(Boolean));
        if (subjects.size === 0 && tr.subject) subjects.add(tr.subject);
        return {
          teacher: tr.name,
          teacherId: tr._id,
          photo: tr.profileImage || "",
          // The teacher record itself, so the avatar can be resolved by RECORD.
          // `photo` alone is just a filename, which cannot address a photo that
          // now lives on Google Drive.
          record: tr,
          subjects: [...subjects],
          count: theirClasses.length,
        };
      })
      .sort((a, b) => a.teacher.localeCompare(b.teacher));
  }, [teacherDirectory, classes]);
  // ---- selected teacher's schedule rows (+ filters) ----
  const teacherRows = useMemo(
    () =>
      classes
        .filter((c) => c.teacher === activeTeacher)
        .sort((a, b) => DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day) || toMinutes(a.startTime) - toMinutes(b.startTime)),
    [classes, activeTeacher]
  );
  // teacher grid, filtered by name or subject
  const visibleTeacherCards = gridSearch.trim()
    ? teacherCards.filter((tc) => {
        const q = gridSearch.trim().toLowerCase();
        return tc.teacher.toLowerCase().includes(q) || tc.subjects.some((s) => s.toLowerCase().includes(q));
      })
    : teacherCards;
  const gradeOptions = [...new Set(teacherRows.map((r) => r.grade).filter(Boolean))];
  const classTypeOptions = [...new Set(teacherRows.map((r) => r.classType).filter(Boolean))];
  const dayOptions = DAY_ORDER.filter((d) => teacherRows.some((r) => r.day === d));
  const visibleRows = teacherRows.filter((r) => {
    if (gradeF && r.grade !== gradeF) return false;
    if (classTypeF && r.classType !== classTypeF) return false;
    if (dayF && r.day !== dayF) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = `${r.grade} ${r.classType || ""} ${r.day} ${r.teacher} ${r.subject}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const teacherSummary = useMemo(() => {
    const total = teacherRows.length;
    const gradeClasses = teacherRows.filter((r) => !isALGrade(r.grade)).length;
    const alClasses = teacherRows.filter((r) => isALGrade(r.grade)).length;
    const totalFees = teacherRows.reduce((s, r) => s + Number(r.fee || 0), 0);
    const subject = teacherRows[0]?.subject || "—";
    return { total, gradeClasses, alClasses, totalFees, subject };
  }, [teacherRows]);
  const activeTeacherCard = activeTeacher
    ? teacherCards.find((tc) => tc.teacher === activeTeacher)
    : null;
  const activeTeacherPhoto = activeTeacherCard?.photo || "";
  const hasFilters = gradeF || classTypeF || dayF || search;
  const clearFilters = () => { setGradeF(""); setClassTypeF(""); setDayF(""); setSearch(""); };
  // ---- theme tokens ----
  const t = {
    page: darkMode ? "#050d22" : COLORS.bg,
    surface: darkMode ? "#0b1b3d" : COLORS.white,
    surfaceSoft: darkMode ? "#0f2249" : "#F6F8FC",
    border: darkMode ? "rgba(255,255,255,0.10)" : "rgba(0,24,69,0.09)",
    text: darkMode ? "#eef3ff" : "#0e1729",
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "rgba(0,24,69,0.38)",
    shadowSm: darkMode ? "0 2px 10px rgba(0,0,0,.4)" : "0 3px 12px rgba(10,22,40,.04)",
  };
  const gradeChip = { fontSize: 11.5, fontWeight: 700, borderRadius: 999, padding: "4px 11px", background: t.surfaceSoft, color: t.navy || COLORS.navy };
  // styled select (pill with chevron)
  const Select = ({ value, onChange, placeholder, options }) => (
    <div style={{ position: "relative" }}>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          appearance: "none", WebkitAppearance: "none", fontFamily: "inherit", fontSize: 12.5, fontWeight: 700,
          color: value ? t.text : t.textMuted, background: t.surface, border: `1px solid ${t.border}`,
          borderRadius: 10, padding: "8px 32px 8px 12px", outline: "none", cursor: "pointer",
        }}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
      <ChevronDown size={12} style={{ position: "absolute", right: 11, top: "50%", transform: "translateY(-50%)", color: t.textFaint, pointerEvents: "none" }} />
    </div>
  );
  // "Total classes" removed — it was just gradeClasses + alClasses, both of
  // which are shown beside it. The remaining three are highlighted-first so
  // the row keeps the one orange headline card the rest of the admin pages
  // use, and each takes a third of the width instead of a quarter.
  const summaryCards = [
    { label: "Grade classes", value: teacherSummary.gradeClasses, icon: MortarboardFill, highlight: true },
    { label: "A/L classes", value: teacherSummary.alClasses, icon: JournalBookmarkFill },
    { label: "Total fees", value: formatFee(teacherSummary.totalFees), icon: CashStack },
  ];
  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <style>{CSS}</style>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />
        <div className="col" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar title="Class timetable" subtitle="Every teacher's schedule, straight from Teacher Management" />
          <div className="container-fluid p-4">
            {loading ? (
              <div className="text-center py-5" style={{ fontSize: 13, color: t.textMuted }}>Loading timetable...</div>
            ) : error ? (
              <div className="d-flex align-items-center gap-2 rounded-4 py-4 px-4" role="alert" style={{ background: "rgba(220,53,69,0.08)", border: "1px solid rgba(220,53,69,0.25)", color: "#dc3545", fontSize: 13 }}>
                <ExclamationTriangleFill size={16} />
                <span>{error}</span>
              </div>
            ) : activeTeacher ? (
              // ========================= DETAIL =========================
              <>
                <button
                  className="tt-back d-inline-flex align-items-center gap-2 border-0 mb-3"
                  style={{ background: "none", color: t.textMuted, fontSize: 12.5, fontWeight: 700, cursor: "pointer" }}
                  onClick={() => setActiveTeacher(null)}
                >
                  <ArrowLeft size={15} /> All teachers
                </button>
                {/* teacher header */}
                <div className="rounded-4 d-flex align-items-center gap-3 flex-wrap position-relative mb-3" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm, padding: "20px 22px", overflow: "hidden" }}>
                  <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 5, background: `linear-gradient(180deg, ${COLORS.primary}, ${COLORS.primaryLight})` }} />
                  <div className="d-grid flex-shrink-0" style={{ width: 58, height: 58, borderRadius: 16, background: `${colorFor(activeTeacher)}1f`, color: colorFor(activeTeacher), placeItems: "center", fontWeight: 800, fontSize: 20, overflow: "hidden" }}>
                    {activeTeacherPhoto ? (
                      <img src={teacherPhotoUrl(activeTeacherCard?.record)} alt={activeTeacher} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      getInitials(activeTeacher)
                    )}
                  </div>
                  <div>
                    <div className="fw-bold" style={{ fontSize: 20, color: t.text }}>{activeTeacher}</div>
                    <div style={{ fontSize: 12.5, color: t.textMuted, fontWeight: 600, marginTop: 3 }}>
                      Subject: <span style={{ color: COLORS.primary, fontWeight: 800 }}>{teacherSummary.subject}</span> · {teacherSummary.total} scheduled {teacherSummary.total === 1 ? "class" : "classes"}
                    </div>
                  </div>
                </div>
                {/* summary cards */}
                <div className="row g-3 mb-3">
                  {summaryCards.map((card, i) => (
                    // Three across on tablet and up so they fill the row
                    // exactly; stacked on the narrowest screens.
                    <div className="col-12 col-md-4" key={i}>
                      <div
                        className="tt-lift rounded-4 h-100 d-flex justify-content-between align-items-center"
                        style={{
                          padding: "16px 18px",
                          background: card.highlight ? `linear-gradient(135deg, ${COLORS.primary}, ${COLORS.primaryLight})` : t.surface,
                          border: card.highlight ? "none" : `1px solid ${t.border}`,
                          boxShadow: card.highlight ? "0 12px 26px rgba(255,146,4,0.28)" : t.shadowSm,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 11.5, fontWeight: 600, color: card.highlight ? "rgba(255,255,255,0.9)" : t.textMuted }}>{card.label}</div>
                          <div className="fw-bold" style={{ fontSize: 22, letterSpacing: "-.02em", lineHeight: 1.1, marginTop: 4, color: card.highlight ? COLORS.white : t.text }}>{card.value}</div>
                        </div>
                        <div className="d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: 42, height: 42, borderRadius: 12, background: card.highlight ? "rgba(255,255,255,0.22)" : t.surfaceSoft }}>
                          <card.icon size={19} color={card.highlight ? COLORS.white : COLORS.navy} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {/* filters */}
                <div className="rounded-4 d-flex align-items-center gap-2 flex-wrap mb-3" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm, padding: "14px 16px" }}>
                  <Select value={gradeF} onChange={setGradeF} placeholder="All grades" options={gradeOptions} />
                  <Select value={classTypeF} onChange={setClassTypeF} placeholder="All class types" options={classTypeOptions} />
                  <Select value={dayF} onChange={setDayF} placeholder="All days" options={dayOptions} />
                  <div className="d-flex align-items-center gap-2 ms-auto" style={{ border: `1px solid ${t.border}`, borderRadius: 10, padding: "8px 12px", background: t.surface }}>
                    <Search size={13} color={t.textFaint} />
                    <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search..." style={{ border: "none", outline: "none", background: "transparent", fontSize: 12.5, width: 160, color: t.text }} />
                  </div>
                  {hasFilters && (
                    <button onClick={clearFilters} style={{ background: "none", border: "none", color: COLORS.primary, fontWeight: 700, fontSize: 12.5, cursor: "pointer" }}>Clear</button>
                  )}
                </div>
                {/* table */}
                <div className="rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm, overflow: "hidden" }}>
                  {visibleRows.length === 0 ? (
                    <div className="text-center py-5" style={{ color: t.textMuted, fontSize: 13 }}>
                      {teacherRows.length === 0 ? "This teacher has no scheduled classes yet." : "No classes match the current filters."}
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table align-middle mb-0">
                        <thead>
                          <tr>
                            {["Grade", "Class Type", "Day", "Start", "End", "Fee", "Status", "Action"].map((h) => (
                              <th key={h} style={{ fontSize: 10.5, letterSpacing: ".06em", textTransform: "uppercase", color: t.textFaint, fontWeight: 800, padding: "13px 16px", borderBottom: `1px solid ${t.border}`, background: t.surfaceSoft, whiteSpace: "nowrap" }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {visibleRows.map((r) => {
                            const color = colorFor(r.grade);
                            const active = (r.status || "Active").toLowerCase() === "active";
                            return (
                              <tr key={r.id} className="tt-row" style={{ borderBottom: `1px solid ${t.border}` }}>
                                <td style={{ padding: "13px 16px" }}>
                                  <span className="fw-bold d-inline-flex align-items-center gap-2" style={{ color: t.text, fontSize: 13.5 }}>
                                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: color, flexShrink: 0 }} />
                                    {r.grade}
                                  </span>
                                </td>
                                <td style={{ padding: "13px 16px" }}>
                                  <span style={{ fontSize: 11.5, fontWeight: 700, borderRadius: 999, padding: "4px 11px", background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` }}>{r.classType || "—"}</span>
                                </td>
                                <td style={{ padding: "13px 16px", fontSize: 13, fontWeight: 700, color: t.text }}>{r.day}</td>
                                <td style={{ padding: "13px 16px", fontSize: 13, fontWeight: 700, color: t.text, whiteSpace: "nowrap" }}>{formatTime(r.startTime)}</td>
                                <td style={{ padding: "13px 16px", fontSize: 13, fontWeight: 700, color: t.text, whiteSpace: "nowrap" }}>{formatTime(r.endTime)}</td>
                                <td style={{ padding: "13px 16px", fontSize: 13, fontWeight: 800, color: t.text, whiteSpace: "nowrap" }}>{formatFee(r.fee)}</td>
                                <td style={{ padding: "13px 16px" }}>
                                  <span className="d-inline-flex align-items-center gap-2" style={{ fontSize: 11.5, fontWeight: 700, borderRadius: 999, padding: "5px 11px", background: active ? "rgba(22,163,74,0.14)" : "rgba(108,117,125,0.14)", color: active ? COLORS.green : "#6c757d" }}>
                                    <span style={{ width: 7, height: 7, borderRadius: "50%", background: "currentColor" }} />
                                    {r.status || "Active"}
                                  </span>
                                </td>
                                <td style={{ padding: "13px 16px" }}>
                                  <button
                                    className="tt-edit d-inline-flex align-items-center gap-2"
                                    onClick={() => goEditSchedule(r)}
                                    style={{ border: `1px solid ${t.border}`, background: t.surface, color: t.text, borderRadius: 10, padding: "7px 13px", fontSize: 12, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" }}
                                  >
                                    <PencilSquare size={12} /> Edit Schedule
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            ) : (
              // ========================= TEACHER GRID =========================
              <>
                <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-3">
                  
                  <div className="d-flex align-items-center gap-2" style={{ border: `1px solid ${t.border}`, borderRadius: 10, padding: "8px 12px", background: t.surface }}>
                    <Search size={13} color={t.textFaint} />
                    <input
                      value={gridSearch}
                      onChange={(e) => setGridSearch(e.target.value)}
                      placeholder="Search by teacher name or subject..."
                      style={{ border: "none", outline: "none", background: "transparent", fontSize: 12.5, width: 220, color: t.text }}
                    />
                  </div>
                </div>
                {teacherCards.length === 0 ? (
                  <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm }}>
                    <PeopleFill size={36} color={t.textFaint} className="mb-3" />
                    <h6 className="fw-bold mb-1" style={{ color: t.text }}>No teachers found</h6>
                    <small style={{ color: t.textMuted }}>Schedules added in Teacher Management will appear here.</small>
                  </div>
                ) : (
                  <div className="row g-3">
                    {visibleTeacherCards.length === 0 ? (
                      <div className="col-12">
                        <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm, color: t.textMuted, fontSize: 13 }}>
                          No teachers match "{gridSearch}".
                        </div>
                      </div>
                    ) : (
                      visibleTeacherCards.map((tc) => {
                        const color = colorFor(tc.teacher);
                        return (
                          <div className="col-md-6 col-xl-4" key={tc.teacher}>
                            <div
                              className="tt-tcard tt-lift rounded-4 h-100"
                              role="button"
                              onClick={() => openTeacher(tc.teacher)}
                              style={{ background: t.surface, border: `1px solid ${t.border}`, boxShadow: t.shadowSm, padding: 18, cursor: "pointer" }}
                            >
                              <div className="d-flex align-items-center gap-3">
                                <div className="d-grid flex-shrink-0" style={{ width: 52, height: 52, borderRadius: 15, background: `${color}1f`, color, placeItems: "center", fontWeight: 800, fontSize: 18, overflow: "hidden" }}>
                                  {tc.photo ? (
                                    <img src={teacherPhotoUrl(tc.record)} alt={tc.teacher} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                                  ) : (
                                    getInitials(tc.teacher)
                                  )}
                                </div>
                                <div style={{ minWidth: 0 }}>
                                  <div className="fw-bold text-truncate" style={{ fontSize: 16, color: t.text }}>{tc.teacher}</div>
                                  <div className="fw-bold text-truncate" style={{ fontSize: 12.5, color: COLORS.primary, marginTop: 1 }}>{tc.subjects.join(", ") || "—"}</div>
                                </div>
                              </div>
                              <div className="d-flex align-items-center justify-content-between mt-3 pt-3" style={{ borderTop: `1px solid ${t.border}` }}>
                                <span style={{ fontSize: 13, fontWeight: 700, color: t.textMuted }}>
                                  <span style={{ color: t.text, fontSize: 16, fontWeight: 800 }}>{tc.count}</span> {tc.count === 1 ? "Schedule" : "Schedules"}
                                </span>
                                <span className="tt-view d-inline-flex align-items-center gap-2" style={{ fontSize: 12, fontWeight: 800, color: t.textMuted }}>
                                  View Timetable <ChevronRight size={13} />
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      {/* ================= EDIT TEACHER MODAL (same one Manage Teachers uses) ================= */}
      {editingTeacherId && (
        <AdminEditTeacherModal
          teacherId={editingTeacherId}
          darkMode={darkMode}
          onClose={() => setEditingTeacherId(null)}
          onUpdated={loadTimetable}
        />
      )}
    </div>
  );
}
export default AdminClassTimetable;
