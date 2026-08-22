import React, { useEffect } from "react";
import { CheckLg } from "react-bootstrap-icons";
import { OL_GRADES, getALBatchYears, CLASS_TYPES, formatGradeLabel } from "../utils/classLevels";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const scheduleKeyOf = (entry) => `${entry.grade}::${entry.classType || ""}`;

// Multi-select chip picker used for assigning a teacher to grades/batches:
// - O/L: toggle chips for Grade 6-11 (unchanged behavior), stored as a flat
//   array of bare grade numbers, e.g. ["6", "10"].
// - A/L: one row per dynamic batch year, each with its own Theory/Revision/
//   Paper Class toggle chips, stored as
//   [{ batchYear: "2027", classTypes: ["Theory","Revision"] }, ...]
//   so a teacher can teach different class types for different batches.
//
// Optionally also captures a day/start time/end time/monthly fee for every
// selected grade/batch — this is what lets a Course actually get created so
// the teacher shows up as bookable on the student Payment page. Pass
// `gradeSchedules` + `onGradeSchedulesChange` to enable it; omit both to get
// the old chips-only behavior.
function GradeMultiPicker({
  grades = [],
  onGradesChange,
  alBatches = [],
  onALBatchesChange,
  gradeSchedules,
  onGradeSchedulesChange,
  activeStyle,
  inactiveStyle,
  chipClassName = "btn rounded-pill fw-bold border-0 d-flex align-items-center gap-1",
  chipStyle = { fontSize: "12px", padding: "8px 14px" },
}) {
  const batchYears = getALBatchYears().map(String);
  const scheduleEnabled = Array.isArray(gradeSchedules) && typeof onGradeSchedulesChange === "function";

  const toggleGrade = (grade) => {
    onGradesChange(
      grades.includes(grade) ? grades.filter((g) => g !== grade) : [...grades, grade]
    );
  };

  const entryFor = (year) => alBatches.find((b) => b.batchYear === year);

  const toggleClassType = (year, classType) => {
    const existing = entryFor(year);
    let next;

    if (existing) {
      const hasType = existing.classTypes.includes(classType);
      const updatedTypes = hasType
        ? existing.classTypes.filter((c) => c !== classType)
        : [...existing.classTypes, classType];

      next =
        updatedTypes.length === 0
          ? alBatches.filter((b) => b.batchYear !== year)
          : alBatches.map((b) => (b.batchYear === year ? { ...b, classTypes: updatedTypes } : b));
    } else {
      next = [...alBatches, { batchYear: year, classTypes: [classType] }];
    }

    onALBatchesChange(next);
  };

  // Keeps gradeSchedules in sync with whatever's currently toggled on: adds a
  // blank schedule row for newly-selected grades/batches, drops rows for
  // deselected ones, and leaves already-filled-in rows untouched.
  useEffect(() => {
    if (!scheduleEnabled) return;

    const expected = [
      // formatGradeLabel instead of a raw `Grade ${g}` template: the grades
      // array is not consistently bare. Real records hold a mix of "7" and
      // "Grade 8", so prefixing unconditionally produced "Grade Grade 8" in
      // the schedule rows below.
      ...grades.map((g) => ({ grade: formatGradeLabel(g), classType: null })),
      ...alBatches.flatMap((b) =>
        (b.classTypes || []).map((ct) => ({ grade: `${b.batchYear} A/L Batch`, classType: ct }))
      ),
    ];

    const expectedKeys = new Set(expected.map(scheduleKeyOf));
    const existingKeys = new Set(gradeSchedules.map(scheduleKeyOf));
    const sameSet =
      expectedKeys.size === existingKeys.size && [...expectedKeys].every((k) => existingKeys.has(k));

    if (sameSet) return;

    const next = expected.map((e) => {
      const existing = gradeSchedules.find((s) => scheduleKeyOf(s) === scheduleKeyOf(e));
      return existing || { ...e, day: "", startTime: "", endTime: "", monthlyFee: "" };
    });

    onGradeSchedulesChange(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grades, alBatches, scheduleEnabled]);

  const updateSchedule = (grade, classType, field, value) => {
    onGradeSchedulesChange(
      gradeSchedules.map((e) =>
        e.grade === grade && (e.classType || "") === (classType || "") ? { ...e, [field]: value } : e
      )
    );
  };

  return (
    <div>
      <div className="fw-bold mb-2" style={{ fontSize: "13px" }}>
        O/L Grades
      </div>
      <div className="d-flex flex-wrap gap-2 mb-4">
        {OL_GRADES.map((g) => {
          const active = grades.includes(g);
          return (
            <button
              type="button"
              key={g}
              className={chipClassName}
              style={{ ...chipStyle, ...(active ? activeStyle : inactiveStyle) }}
              onClick={() => toggleGrade(g)}
            >
              {active && <CheckLg size={11} />}
              {formatGradeLabel(g)}
            </button>
          );
        })}
      </div>

      <div className="fw-bold mb-2" style={{ fontSize: "13px" }}>
        A/L Batches
      </div>
      <div className="d-flex flex-column gap-3">
        {batchYears.map((year) => {
          const entry = entryFor(year);
          return (
            <div key={year}>
              <div className="mb-1" style={{ fontSize: "12px", fontWeight: 600 }}>
                {year} A/L Batch
              </div>
              <div className="d-flex flex-wrap gap-2">
                {CLASS_TYPES.map((ct) => {
                  const active = Boolean(entry && entry.classTypes.includes(ct));
                  return (
                    <button
                      type="button"
                      key={ct}
                      className={chipClassName}
                      style={{ ...chipStyle, ...(active ? activeStyle : inactiveStyle) }}
                      onClick={() => toggleClassType(year, ct)}
                    >
                      {active && <CheckLg size={11} />}
                      {ct}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {scheduleEnabled && (
        <div className="mt-4">
          <div className="fw-bold mb-2" style={{ fontSize: "13px" }}>
            Schedule &amp; fee
          </div>
          {gradeSchedules.length === 0 ? (
            <div style={{ fontSize: "12px", color: "#8b94a8" }}>
              Select at least one grade or A/L batch above to set its day, time and fee.
            </div>
          ) : (
            <div className="d-flex flex-column gap-2">
              {gradeSchedules.map((entry) => (
                <div
                  key={scheduleKeyOf(entry)}
                  className="row g-2 align-items-center p-2 rounded-3"
                  style={{ background: "rgba(0,24,69,0.04)" }}
                >
                  <div className="col-12 col-md-3 fw-bold" style={{ fontSize: "12.5px" }}>
                    {entry.classType ? `${entry.grade} – ${entry.classType}` : entry.grade}
                  </div>
                  <div className="col-6 col-md-3">
                    <select
                      className="form-select form-select-sm"
                      value={entry.day}
                      onChange={(e) => updateSchedule(entry.grade, entry.classType, "day", e.target.value)}
                    >
                      <option value="">Day</option>
                      {DAYS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-6 col-md-2">
                    <input
                      type="time"
                      className="form-control form-control-sm"
                      value={entry.startTime}
                      onChange={(e) => updateSchedule(entry.grade, entry.classType, "startTime", e.target.value)}
                    />
                  </div>
                  <div className="col-6 col-md-2">
                    <input
                      type="time"
                      className="form-control form-control-sm"
                      value={entry.endTime}
                      onChange={(e) => updateSchedule(entry.grade, entry.classType, "endTime", e.target.value)}
                    />
                  </div>
                  <div className="col-6 col-md-2">
                    <input
                      type="number"
                      className="form-control form-control-sm"
                      placeholder="Fee (Rs.)"
                      value={entry.monthlyFee}
                      onChange={(e) => updateSchedule(entry.grade, entry.classType, "monthlyFee", e.target.value)}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default GradeMultiPicker;
