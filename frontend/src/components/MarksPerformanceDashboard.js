import React, { useState, useEffect, useMemo } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import API from "../services/api";
import {
  PeopleFill,
  ClipboardDataFill,
  GraphUp,
  TrophyFill,
  CheckCircleFill,
  XCircleFill,
  FileEarmarkPdfFill,
  FileEarmarkSpreadsheetFill,
  FunnelFill,
  ArrowCounterclockwise,
} from "react-bootstrap-icons";

// Brand palette — matches every other page built this session.
const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

// Teacher/Admin "Results & Performance" — read-only analysis of marks
// already saved via the (untouched) Give Marks flow. Shared between
// TeacherAssessments.js and AdminAssessments.js: pass `teacherId` to
// scope the whole dashboard to one teacher's own classes (Teacher role);
// omit it entirely for a system-wide view (Admin role). Every number here
// comes from GET /api/marks-analytics — nothing is computed from a second,
// duplicate source, and no marks are ever written from this component.
function MarksPerformanceDashboard({ darkMode, teacherId, teacherName }) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  const [subject, setSubject] = useState("");
  const [classKey, setClassKey] = useState(""); // "<grade>||<classType>"
  const [yearFilter, setYearFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const [assessmentFilter, setAssessmentFilter] = useState("");

  useEffect(() => {
    loadAnalytics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teacherId, subject, classKey, yearFilter, monthFilter, assessmentFilter]);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const params = {};
      if (teacherId) params.teacherId = teacherId;
      if (subject) params.subject = subject;
      if (classKey) {
        const [g, ct] = classKey.split("||");
        params.grade = g;
        if (ct) params.classType = ct;
      }
      if (yearFilter) params.year = yearFilter;
      if (monthFilter) params.month = monthFilter;
      if (assessmentFilter) params.assessmentId = assessmentFilter;
      const res = await API.get("/marks-analytics", { params });
      setData(res.data?.data || null);
    } catch (err) {
      console.log(err);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  const clearFilters = () => {
    setSubject("");
    setClassKey("");
    setYearFilter("");
    setMonthFilter("");
    setAssessmentFilter("");
  };

  const hasActiveFilters = subject || classKey || yearFilter || monthFilter || assessmentFilter;

  // ---- theme tokens ----
  const t = {
    surface: darkMode ? "rgba(255,255,255,0.06)" : COLORS.white,
    surfaceSoft: darkMode ? "rgba(255,255,255,0.04)" : COLORS.bg,
    border: darkMode ? "rgba(255,255,255,0.12)" : "rgba(0,24,69,0.10)",
    text: darkMode ? COLORS.white : COLORS.navy,
    textMuted: darkMode ? "rgba(255,255,255,0.6)" : "rgba(0,24,69,0.55)",
    textFaint: darkMode ? "rgba(255,255,255,0.4)" : "rgba(0,24,69,0.35)",
  };
  const fieldStyle = { background: t.surfaceSoft, color: t.text, border: `1px solid ${t.border}` };

  const scoreTone = (percent) => {
    if (percent === null || percent === undefined) return t.textFaint;
    if (percent >= 75) return "#10b981";
    if (percent >= 40) return "#f59e0b";
    return "#ef4444";
  };

  const classLabel = (grade, classType) => `${grade}${classType ? ` ${classType}` : ""}`;

  const filterOptions = data?.filterOptions;
  const summary = data?.summary;

  // The Assessment dropdown narrows itself to whatever the other selected
  // filters already imply — purely client-side, reusing the same
  // filterOptions.assessments list the backend already returned.
  const visibleAssessmentOptions = useMemo(() => {
    const all = filterOptions?.assessments || [];
    const [g, ct] = classKey ? classKey.split("||") : [null, null];
    return all.filter((a) => {
      if (subject && a.subject !== subject) return false;
      if (g && a.grade !== g) return false;
      if (classKey && (a.classType || "") !== (ct || "")) return false;
      if (yearFilter && a.year !== Number(yearFilter)) return false;
      if (monthFilter && a.month !== monthFilter) return false;
      return true;
    });
  }, [filterOptions, subject, classKey, yearFilter, monthFilter]);

  const statCards = summary
    ? [
        { label: "Total Students", value: summary.totalStudents, icon: PeopleFill, color: "#4f46e5" },
        { label: "Assessments", value: summary.totalAssessments, icon: ClipboardDataFill, color: "#0ea5e9" },
        { label: "Class Average", value: `${summary.classAverage}%`, icon: GraphUp, highlight: true },
        { label: "Highest Mark", value: `${summary.highestMarkPct}%`, icon: TrophyFill, color: "#10b981" },
        { label: "Lowest Mark", value: `${summary.lowestMarkPct}%`, icon: GraphUp, color: "#ef4444" },
        { label: "Passed", value: summary.passCount, icon: CheckCircleFill, color: "#10b981" },
        { label: "Failed", value: summary.failCount, icon: XCircleFill, color: "#ef4444" },
      ]
    : [];

  // ---- Report Download — always reflects whatever filters are currently
  // selected, since it reads straight from `data`, which is refetched on
  // every filter change. ----
  const reportMeta = () => ({
    subject: subject || "All subjects",
    classLabel: classKey ? classLabel(...classKey.split("||")) : "All classes",
    year: yearFilter || "All years",
    month: monthFilter || "All months",
  });

  const downloadPdf = () => {
    if (!data) return;
    const meta = reportMeta();
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text("Results & Performance Report", 14, 16);
    doc.setFontSize(9.5);
    let y = 23;
    doc.text(`Subject: ${meta.subject}    Class: ${meta.classLabel}    Year: ${meta.year}    Month: ${meta.month}`, 14, y);
    y += 6;
    if (teacherName) {
      doc.text(`Teacher: ${teacherName}`, 14, y);
      y += 6;
    }
    doc.text(
      `Class Average: ${data.summary.classAverage}%    Highest: ${data.summary.highestMarkPct}%    Lowest: ${data.summary.lowestMarkPct}%    Passed: ${data.summary.passCount}    Failed: ${data.summary.failCount}`,
      14,
      y
    );

    autoTable(doc, {
      startY: y + 6,
      head: [["Assessment", "Subject", "Exam Date", "Average", "Highest", "Lowest"]],
      body: data.assessmentPerformance.map((a) => [
        a.title,
        a.subject,
        a.date ? new Date(a.date).toLocaleDateString() : "-",
        `${a.average}%`,
        `${a.highest}%`,
        `${a.lowest}%`,
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [0, 24, 69] },
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 8,
      head: [["Rank", "Student", "Assessments", "Obtained", "Possible", "Average"]],
      body: data.studentPerformance.map((s) => [
        s.rank || "-",
        s.studentName,
        s.assessmentsCount,
        s.totalObtained,
        s.totalPossible,
        s.average !== null ? `${s.average}%` : "-",
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [0, 24, 69] },
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 8,
      head: [[`Monthly Performance (${data.monthlyPerformance.year})`, "Average"]],
      body: data.monthlyPerformance.monthly.map((m) => [m.month, `${m.average}%`]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [0, 24, 69] },
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 8,
      head: [["Student", "Assessment", "Exam Date", "Obtained", "Total", "Percentage"]],
      body: data.detailedMarks.map((m) => [
        m.studentName,
        m.assessmentTitle,
        m.date ? new Date(m.date).toLocaleDateString() : "-",
        m.obtained,
        m.total,
        `${m.percent}%`,
      ]),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [0, 24, 69] },
    });

    doc.save("results-performance-report.pdf");
  };

  const downloadExcel = () => {
    if (!data) return;
    const meta = reportMeta();
    const wb = XLSX.utils.book_new();

    const summaryRows = [
      ["Results & Performance Report"],
      ["Subject", meta.subject],
      ["Class", meta.classLabel],
      ["Year", meta.year],
      ["Month", meta.month],
    ];
    if (teacherName) summaryRows.push(["Teacher", teacherName]);
    summaryRows.push(
      [],
      ["Total Students", data.summary.totalStudents],
      ["Total Assessments", data.summary.totalAssessments],
      ["Class Average", `${data.summary.classAverage}%`],
      ["Highest Mark", `${data.summary.highestMarkPct}%`],
      ["Lowest Mark", `${data.summary.lowestMarkPct}%`],
      ["Passed", data.summary.passCount],
      ["Failed", data.summary.failCount]
    );
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summaryRows), "Summary");

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ["Assessment", "Subject", "Exam Date", "Average", "Highest", "Lowest"],
        ...data.assessmentPerformance.map((a) => [
          a.title,
          a.subject,
          a.date ? new Date(a.date).toLocaleDateString() : "-",
          `${a.average}%`,
          `${a.highest}%`,
          `${a.lowest}%`,
        ]),
      ]),
      "Assessment Performance"
    );

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ["Rank", "Student", "Assessments", "Obtained", "Possible", "Average"],
        ...data.studentPerformance.map((s) => [
          s.rank || "-",
          s.studentName,
          s.assessmentsCount,
          s.totalObtained,
          s.totalPossible,
          s.average !== null ? `${s.average}%` : "-",
        ]),
      ]),
      "Student Performance"
    );

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([["Month", "Average"], ...data.monthlyPerformance.monthly.map((m) => [m.month, `${m.average}%`])]),
      "Monthly Performance"
    );

    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([
        ["Student", "Assessment", "Exam Date", "Obtained", "Total", "Percentage"],
        ...data.detailedMarks.map((m) => [
          m.studentName,
          m.assessmentTitle,
          m.date ? new Date(m.date).toLocaleDateString() : "-",
          m.obtained,
          m.total,
          `${m.percent}%`,
        ]),
      ]),
      "Detailed Marks"
    );

    XLSX.writeFile(wb, "results-performance-report.xlsx");
  };

  return (
    <div>
      {/* ================= FILTERS + DOWNLOAD ================= */}
      <div
        className="rounded-4 p-3 mb-4 d-flex flex-wrap align-items-center gap-2"
        style={{ background: t.surface, border: `1px solid ${t.border}` }}
      >
        <span className="d-flex align-items-center gap-2 fw-bold" style={{ color: t.text, fontSize: 13 }}>
          <FunnelFill size={13} color={COLORS.primary} /> Filters
        </span>

        <select className="form-select rounded-pill" style={{ ...fieldStyle, width: "auto", fontSize: 12.5 }} value={subject} onChange={(e) => setSubject(e.target.value)}>
          <option value="">All subjects</option>
          {(filterOptions?.subjects || []).map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        <select className="form-select rounded-pill" style={{ ...fieldStyle, width: "auto", fontSize: 12.5 }} value={classKey} onChange={(e) => setClassKey(e.target.value)}>
          <option value="">All classes</option>
          {(filterOptions?.classes || []).map((c) => {
            const key = `${c.grade}||${c.classType || ""}`;
            return (
              <option key={key} value={key}>{classLabel(c.grade, c.classType)}</option>
            );
          })}
        </select>

        <select className="form-select rounded-pill" style={{ ...fieldStyle, width: "auto", fontSize: 12.5 }} value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
          <option value="">All years</option>
          {(filterOptions?.years || []).map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>

        <select className="form-select rounded-pill" style={{ ...fieldStyle, width: "auto", fontSize: 12.5 }} value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)}>
          <option value="">All months</option>
          {(filterOptions?.months || []).map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>

        <select
          className="form-select rounded-pill"
          style={{ ...fieldStyle, width: "auto", maxWidth: 220, fontSize: 12.5 }}
          value={assessmentFilter}
          onChange={(e) => setAssessmentFilter(e.target.value)}
        >
          <option value="">All assessments</option>
          {visibleAssessmentOptions.map((a) => (
            <option key={a.id} value={a.id}>{a.title}</option>
          ))}
        </select>

        {hasActiveFilters && (
          <button
            className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-1"
            style={{ background: t.surfaceSoft, color: t.text, fontSize: 12 }}
            onClick={clearFilters}
          >
            <ArrowCounterclockwise size={12} /> Clear
          </button>
        )}

        <div className="ms-auto d-flex gap-2">
          <button
            className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
            style={{ background: "#ef44441f", color: "#ef4444", fontSize: 12, padding: "8px 16px" }}
            onClick={downloadPdf}
            disabled={!data || data.summary.totalAssessments === 0}
          >
            <FileEarmarkPdfFill size={13} /> PDF
          </button>
          <button
            className="btn btn-sm rounded-pill fw-bold border-0 d-flex align-items-center gap-2"
            style={{ background: "#10b9811f", color: "#10b981", fontSize: 12, padding: "8px 16px" }}
            onClick={downloadExcel}
            disabled={!data || data.summary.totalAssessments === 0}
          >
            <FileEarmarkSpreadsheetFill size={13} /> Excel
          </button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-5" style={{ color: t.textMuted }}>Loading performance data…</div>
      ) : !data || data.summary.totalAssessments === 0 ? (
        <div className="text-center py-5 rounded-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
          <ClipboardDataFill size={40} color={t.textFaint} className="mb-3" />
          <h6 className="fw-bold mb-1" style={{ color: t.text }}>No assessment data to analyze yet</h6>
          <small style={{ color: t.textMuted }}>
            {hasActiveFilters ? "Try a different filter combination." : "Performance will appear here once assessments and marks exist."}
          </small>
        </div>
      ) : (
        <>
          {/* ================= SUMMARY CARDS ================= */}
          <div className="row g-3 mb-4">
            {statCards.map((card, i) => (
              <div className="col-6 col-md-4 col-xl-3" key={i}>
                <div className="rounded-4 h-100 p-3" style={{ background: card.highlight ? COLORS.primary : t.surface, border: card.highlight ? "none" : `1px solid ${t.border}` }}>
                  <div className="d-flex justify-content-between align-items-start">
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 600, color: card.highlight ? "rgba(255,255,255,0.85)" : t.textMuted }} className="mb-2">{card.label}</div>
                      <h4 className="fw-bold mb-0" style={{ color: card.highlight ? COLORS.white : t.text }}>{card.value}</h4>
                    </div>
                    <div className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: 38, height: 38, background: card.highlight ? "rgba(255,255,255,0.20)" : `${card.color}1f` }}>
                      <card.icon size={16} color={card.highlight ? COLORS.white : card.color} />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* ================= TOP PERFORMERS ================= */}
          <div className="row g-3 mb-4">
            <div className="col-lg-8">
              <div className="rounded-4 p-4 h-100" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                <div className="d-flex align-items-center gap-2 mb-3">
                  <TrophyFill size={16} color={COLORS.primary} />
                  <h6 className="fw-bold mb-0" style={{ color: t.text }}>Top Performers</h6>
                </div>
                <div className="table-responsive">
                  <table className="table align-middle mb-0" style={{ fontSize: 12.5 }}>
                    <thead>
                      <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                        {["Rank", "Student", "Average"].map((h) => (
                          <th key={h} style={{ color: t.textMuted, fontWeight: 700, fontSize: 11, textTransform: "uppercase", border: "none" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.topPerformers.map((s) => (
                        <tr key={s.studentId} style={{ borderBottom: `1px solid ${t.border}` }}>
                          <td style={{ color: t.text, fontWeight: 700 }}>{s.rank}</td>
                          <td style={{ color: t.text, fontWeight: 600 }}>{s.studentName}</td>
                          <td style={{ color: scoreTone(s.average), fontWeight: 700 }}>{s.average}%</td>
                        </tr>
                      ))}
                      {data.topPerformers.length === 0 && (
                        <tr>
                          <td colSpan={3} className="text-center py-3" style={{ color: t.textFaint }}>No marks entered yet.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            <div className="col-lg-4">
              <div className="rounded-4 p-4 h-100 d-flex flex-column justify-content-center" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: t.textMuted, textTransform: "uppercase" }} className="mb-2">Highest Mark</div>
                {data.highestMarkRecord ? (
                  <>
                    <h3 className="fw-bold mb-1" style={{ color: COLORS.primary }}>{data.highestMarkRecord.obtained}/{data.highestMarkRecord.total}</h3>
                    <div style={{ fontSize: 13, color: t.textMuted }}>Student: <strong style={{ color: t.text }}>{data.highestMarkRecord.studentName}</strong></div>
                    <div style={{ fontSize: 12, color: t.textFaint }}>{data.highestMarkRecord.assessmentTitle}</div>
                  </>
                ) : (
                  <div style={{ color: t.textFaint, fontSize: 13 }}>No marks yet.</div>
                )}
              </div>
            </div>
          </div>

          {/* ================= ASSESSMENT PERFORMANCE ================= */}
          <div className="row g-3 mb-4">
            <div className="col-lg-6">
              <div className="rounded-4 p-4 h-100" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                <div className="d-flex align-items-center gap-2 mb-3">
                  <ClipboardDataFill size={16} color={COLORS.navy} />
                  <h6 className="fw-bold mb-0" style={{ color: t.text }}>Assessment Performance</h6>
                </div>
                <div className="table-responsive">
                  <table className="table align-middle mb-0" style={{ fontSize: 12.5 }}>
                    <thead>
                      <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                        {["Assessment", "Average", "Highest", "Lowest"].map((h) => (
                          <th key={h} style={{ color: t.textMuted, fontWeight: 700, fontSize: 11, textTransform: "uppercase", border: "none" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.assessmentPerformance.map((a) => (
                        <tr key={a.assessmentId} style={{ borderBottom: `1px solid ${t.border}` }}>
                          <td className="text-truncate" style={{ color: t.text, fontWeight: 600, maxWidth: 160 }} title={a.title}>{a.title}</td>
                          <td style={{ color: scoreTone(a.average), fontWeight: 700 }}>{a.average}%</td>
                          <td style={{ color: t.textMuted }}>{a.highest}%</td>
                          <td style={{ color: t.textMuted }}>{a.lowest}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
            <div className="col-lg-6">
              <div className="rounded-4 p-4 h-100" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
                <div className="d-flex align-items-center gap-2 mb-3">
                  <GraphUp size={16} color={COLORS.navy} />
                  <h6 className="fw-bold mb-0" style={{ color: t.text }}>Assessment Averages</h6>
                </div>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={data.assessmentPerformance.map((a) => ({ name: a.title.length > 10 ? `${a.title.slice(0, 10)}…` : a.title, average: a.average }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
                    <XAxis dataKey="name" stroke={t.textMuted} fontSize={11} />
                    <YAxis stroke={t.textMuted} fontSize={11} domain={[0, 100]} />
                    <Tooltip contentStyle={{ background: t.surface, border: `1px solid ${t.border}`, borderRadius: 12, color: t.text }} formatter={(v) => `${v}%`} />
                    <Bar dataKey="average" fill={COLORS.primary} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* ================= MONTHLY PERFORMANCE GRAPH ================= */}
          <div className="rounded-4 p-4 mb-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
            <div className="d-flex align-items-center gap-2 mb-3">
              <GraphUp size={16} color={COLORS.navy} />
              <h6 className="fw-bold mb-0" style={{ color: t.text }}>Monthly Performance — {data.monthlyPerformance.year}</h6>
            </div>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={data.monthlyPerformance.monthly.map((m) => ({ month: m.month.slice(0, 3), average: m.average }))}>
                <CartesianGrid strokeDasharray="3 3" stroke={t.border} />
                <XAxis dataKey="month" stroke={t.textMuted} fontSize={12} />
                <YAxis stroke={t.textMuted} fontSize={12} domain={[0, 100]} />
                <Tooltip contentStyle={{ background: t.surface, border: `1px solid ${t.border}`, borderRadius: 12, color: t.text }} formatter={(v) => `${v}%`} />
                <Line type="monotone" dataKey="average" stroke={COLORS.primary} strokeWidth={3} dot={{ r: 4, fill: COLORS.primary }} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* ================= STUDENT PERFORMANCE TABLE ================= */}
          <div className="rounded-4 p-4" style={{ background: t.surface, border: `1px solid ${t.border}` }}>
            <div className="d-flex align-items-center gap-2 mb-3">
              <PeopleFill size={16} color={COLORS.navy} />
              <h6 className="fw-bold mb-0" style={{ color: t.text }}>Student Performance</h6>
            </div>
            <div className="table-responsive">
              <table className="table align-middle mb-0" style={{ fontSize: 12.5 }}>
                <thead>
                  <tr style={{ borderBottom: `2px solid ${t.border}` }}>
                    {["Rank", "Student", "Assessments", "Total Obtained", "Total Possible", "Average"].map((h) => (
                      <th key={h} style={{ color: t.textMuted, fontWeight: 700, fontSize: 11, textTransform: "uppercase", border: "none" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.studentPerformance.map((s) => (
                    <tr key={s.studentId} style={{ borderBottom: `1px solid ${t.border}` }}>
                      <td style={{ color: t.text, fontWeight: 700 }}>{s.rank || "—"}</td>
                      <td style={{ color: t.text, fontWeight: 600 }}>{s.studentName}</td>
                      <td style={{ color: t.textMuted }}>{s.assessmentsCount}</td>
                      <td style={{ color: t.textMuted }}>{s.totalObtained}</td>
                      <td style={{ color: t.textMuted }}>{s.totalPossible}</td>
                      <td style={{ color: s.average !== null ? scoreTone(s.average) : t.textFaint, fontWeight: 700 }}>
                        {s.average !== null ? `${s.average}%` : "—"}
                      </td>
                    </tr>
                  ))}
                  {data.studentPerformance.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center py-3" style={{ color: t.textFaint }}>No students enrolled in this class yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default MarksPerformanceDashboard;
