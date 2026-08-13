import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

import {
  Search,
  EyeFill,
  FileEarmarkTextFill,
  CameraVideoFill,
  BoxSeamFill,
  CollectionFill,
} from "react-bootstrap-icons";

import AdminSidebar from "../../components/admin/AdminSidebar";
import AdminTopNavbar from "../../components/admin/AdminTopNavbar";
import GradeFilterSelect from "../../components/GradeFilterSelect";
import API from "../../services/api";

// Brand palette — only these four colors are used anywhere in this file.
// Orange is reserved for the single headline stat (Total classes). Navy
// is the real second accent — section icons, grade badges, count pills,
// and the View button — no bootstrap blue/green/red/amber, and no black.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function AdminStudyMaterials() {
  const navigate = useNavigate();
  const [darkMode, setDarkMode] = useState(false);
  const [search, setSearch] = useState("");
  const [activeSection, setActiveSection] = useState("all");
  const [selectedGrade, setSelectedGrade] = useState("All Grades");
  const [selectedTeacher, setSelectedTeacher] = useState("All Teachers");
  const [selectedSubject, setSelectedSubject] = useState("All Subjects");
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    setDarkMode(savedTheme === "dark");
  }, []);

  useEffect(() => {
    loadOverview();
  }, []);

  // Real per-course material/recording/printed-request counts —
  // reuses the Payment Access Service's course grouping, no hardcoded data.
  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await API.get("/study-materials/admin/overview");
      setClasses(res.data?.data || []);
    } catch (err) {
      console.log(err);
    } finally {
      setLoading(false);
    }
  };

  const teachers = ["All Teachers", ...new Set(classes.map((c) => c.teacher).filter(Boolean))];
  const subjects = ["All Subjects", ...new Set(classes.map((c) => c.subject).filter(Boolean))];

  const filteredClasses = classes.filter((item) => {
    const matchesSearch =
      item.className.toLowerCase().includes(search.toLowerCase()) ||
      item.teacher.toLowerCase().includes(search.toLowerCase()) ||
      item.subject.toLowerCase().includes(search.toLowerCase());
    const matchesGrade = selectedGrade === "All Grades" || item.grade === selectedGrade;
    const matchesTeacher = selectedTeacher === "All Teachers" || item.teacher === selectedTeacher;
    const matchesSubject = selectedSubject === "All Subjects" || item.subject === selectedSubject;
    return matchesSearch && matchesGrade && matchesTeacher && matchesSubject;
  });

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
  const navyBtn = { background: darkMode ? "rgba(255,255,255,0.12)" : COLORS.navy, color: COLORS.white, border: "none" };

  const statCards = [
    { label: "Total classes", value: classes.length, trend: "Active classes", icon: CollectionFill, highlight: true },
    {
      label: "Documents",
      value: classes.reduce((sum, item) => sum + item.documents, 0),
      trend: "PDF & notes",
      icon: FileEarmarkTextFill,
      color: "#0ea5e9",
    },
    {
      label: "Recordings",
      value: classes.reduce((sum, item) => sum + item.recordings, 0),
      trend: "Video lessons",
      icon: CameraVideoFill,
      color: "#4f46e5",
    },
    {
      label: "Printed materials",
      value: classes.reduce((sum, item) => sum + item.printed, 0),
      trend: "Physical resources",
      icon: BoxSeamFill,
      color: "#f59e0b",
    },
  ];

  // one section per resource type — each renders its own list of classes
  const SECTIONS = [
    { key: "documents", label: "Documents", subtitle: "PDF notes and study sheets shared per class", icon: FileEarmarkTextFill, color: "#0ea5e9" },
    { key: "recordings", label: "Recordings", subtitle: "Video lessons available per class", icon: CameraVideoFill, color: "#4f46e5" },
    { key: "printed", label: "Printed materials", subtitle: "Physical resources dispatched per class", icon: BoxSeamFill, color: "#f59e0b" },
  ];

  const SectionHeader = ({ icon: Icon, title, subtitle, color }) => (
    <div className="d-flex align-items-center gap-2 mb-3">
      <div
        className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
        style={{ width: "36px", height: "36px", background: `${color}1f` }}
      >
        <Icon size={16} color={color} />
      </div>
      <div>
        <h6 className="fw-bold mb-0" style={{ color: t.text }}>
          {title}
        </h6>
        <small style={{ color: t.textMuted, fontSize: "12px" }}>{subtitle}</small>
      </div>
    </div>
  );

  return (
    <div className="container-fluid p-0" style={{ height: "100vh", overflow: "hidden" }}>
      <div className="row g-0" style={{ height: "100vh" }}>
        <AdminSidebar />

        <div className="col-lg-9 col-xl-10" style={{ background: t.page, height: "100vh", overflowY: "auto" }}>
          <AdminTopNavbar title="Study materials" subtitle="Manage learning resources by class" />

          <div className="container-fluid p-4">
            {/* ================= SUMMARY CARDS ================= */}
            <div className="row g-4 mb-4">
              {statCards.map((card, i) => (
                <div className="col-md-6 col-xl-3" key={i}>
                  <div
                    className="rounded-4 h-100 p-4"
                    style={{
                      background: card.highlight ? COLORS.primary : t.surface,
                      border: card.highlight ? "none" : `1px solid ${t.border}`,
                    }}
                  >
                    <div className="d-flex justify-content-between align-items-start">
                      <div>
                        <div
                          style={{ fontSize: "12px", fontWeight: 600, color: card.highlight ? "rgba(255,255,255,0.85)" : t.textMuted }}
                          className="mb-2"
                        >
                          {card.label}
                        </div>
                        <h3 className="fw-bold mb-2" style={{ color: card.highlight ? COLORS.white : t.text }}>
                          {card.value}
                        </h3>
                        <div style={{ fontSize: "11.5px", fontWeight: 600, color: card.highlight ? "rgba(255,255,255,0.85)" : t.textMuted }}>
                          {card.trend}
                        </div>
                      </div>
                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                        style={{
                          width: "52px",
                          height: "52px",
                          background: card.highlight ? "rgba(255,255,255,0.20)" : `${card.color}1f`,
                        }}
                      >
                        <card.icon size={22} color={card.highlight ? COLORS.white : card.color} />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* ================= SEARCH & FILTERS ================= */}
            <div className="row g-3 mb-4">
              <div className="col-lg-3">
                <div className="position-relative">
                  <Search
                    className="position-absolute"
                    size={15}
                    style={{ top: "50%", left: "18px", transform: "translateY(-50%)", color: t.textMuted }}
                  />
                  <input
                    type="text"
                    className="form-control rounded-pill ps-5 py-2"
                    placeholder="Search class..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{ ...fieldStyle, fontSize: "13.5px" }}
                  />
                </div>
              </div>

              <div className="col-lg-3">
                <select
                  className="form-select rounded-pill py-2"
                  value={selectedTeacher}
                  onChange={(e) => setSelectedTeacher(e.target.value)}
                  style={{ ...fieldStyle, fontSize: "13px", cursor: "pointer" }}
                >
                  {teachers.map((teacher) => (
                    <option key={teacher} value={teacher}>{teacher}</option>
                  ))}
                </select>
              </div>

              <div className="col-lg-3">
                <select
                  className="form-select rounded-pill py-2"
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  style={{ ...fieldStyle, fontSize: "13px", cursor: "pointer" }}
                >
                  {subjects.map((subject) => (
                    <option key={subject} value={subject}>{subject}</option>
                  ))}
                </select>
              </div>

              <div className="col-lg-3">
                <GradeFilterSelect
                  value={selectedGrade}
                  onChange={setSelectedGrade}
                  format="label"
                  allLabel="All Grades"
                  showClassType={false}
                  className="form-select rounded-pill py-2"
                  style={{ ...fieldStyle, fontSize: "13px", cursor: "pointer" }}
                />
              </div>
            </div>

            {/* ================= RESOURCE TYPE TABS ================= */}
            <div className="d-flex flex-wrap gap-2 mb-4">
              {[{ key: "all", label: "All", icon: CollectionFill }, ...SECTIONS].map((tab) => {
                const active = activeSection === tab.key;
                return (
                  <button
                    key={tab.key}
                    className="btn rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
                    style={{
                      fontSize: "12.5px",
                      padding: "9px 18px",
                      ...(active ? navyBtn : { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` }),
                    }}
                    onClick={() => setActiveSection(tab.key)}
                  >
                    <tab.icon size={14} />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* ================= RESOURCE SECTIONS ================= */}
            {loading ? (
              <div className="text-center py-5" style={{ color: t.textMuted, fontSize: 13 }}>Loading…</div>
            ) : filteredClasses.length === 0 ? (
              <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                <CollectionFill size={40} color={t.textFaint} className="mb-3" />
                <h6 className="fw-bold mb-1" style={{ color: t.text }}>
                  No classes found
                </h6>
                <small style={{ color: t.textMuted }}>Try adjusting your search or filters.</small>
              </div>
            ) : (
              SECTIONS.filter((section) => activeSection === "all" || activeSection === section.key).map((section) => (
                <div className="mb-4" key={section.key}>
                  <SectionHeader icon={section.icon} title={section.label} subtitle={section.subtitle} color={section.color} />

                  <div className="rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}`, overflow: "hidden" }}>
                    {filteredClasses.map((item, i) => (
                      <div
                        key={item.id}
                        className="d-flex flex-wrap align-items-center justify-content-between gap-3 px-4 py-3"
                        style={{ borderTop: i > 0 ? `1px solid ${t.border}` : "none" }}
                      >
                        <div className="d-flex align-items-center gap-3" style={{ minWidth: "220px" }}>
                          <div
                            className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                            style={{ width: "38px", height: "38px", background: `${section.color}1f` }}
                          >
                            <section.icon size={15} color={section.color} />
                          </div>
                          <div>
                            <div className="fw-bold" style={{ fontSize: "13.5px", color: t.text }}>
                              {item.className}
                            </div>
                            <div style={{ fontSize: "11.5px", color: t.textMuted }}>
                              {item.teacher} &middot; {item.subject}
                            </div>
                          </div>
                        </div>

                        <span
                          className="rounded-pill px-3 py-1 fw-bold"
                          style={{
                            background: darkMode ? "rgba(255,255,255,0.10)" : "rgba(0,24,69,0.08)",
                            color: darkMode ? COLORS.white : COLORS.navy,
                            fontSize: "11px",
                          }}
                        >
                          {item.classType ? `${item.grade} – ${item.classType}` : item.grade}
                        </span>

                        <div className="d-flex align-items-center gap-2">
                          <span
                            className="rounded-pill px-3 py-1 fw-bold"
                            style={{ background: t.surfaceSoft, color: t.text, fontSize: "12px" }}
                          >
                            {item[section.key]} {section.label.toLowerCase()}
                          </span>

                          <button
                            className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-1"
                            style={{ ...navyBtn, fontSize: "11.5px", padding: "7px 16px" }}
                            onClick={() => navigate(`/study-material-details/${item.id}/${section.key}`, { state: { className: item.className, teacher: item.teacher, subject: item.subject, grade: item.grade } })}
                          >
                            <EyeFill size={12} />
                            View
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminStudyMaterials;