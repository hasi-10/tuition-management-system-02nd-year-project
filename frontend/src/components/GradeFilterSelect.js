import React from "react";
import { OL_GRADES, getALBatchLabels, isALBatch, CLASS_TYPES } from "../utils/classLevels";

// Single-select grade/batch picker used everywhere a form or filter bar
// needs to choose a class level: O/L Grade 6-11, or a dynamic A/L Batch.
// When an A/L batch is selected, a second "Class type" select appears.
//
// `format` controls how O/L values are stored/returned — some existing
// screens store the bare number ("10"), others store the full label
// ("Grade 10"). A/L batches are always returned as the full batch label
// (e.g. "2027 A/L Batch") since there's no legacy bare-number form for them.
function GradeFilterSelect({
  value,
  onChange,
  classType,
  onClassTypeChange,
  format = "number", // "number" | "label"
  allLabel, // e.g. "All Grades" — adds it as the first option
  placeholder, // e.g. "Choose grade" — adds a blank first option (ignored if allLabel is set)
  className = "form-select rounded-pill",
  style,
  showClassType = true,
}) {
  const alBatches = getALBatchLabels();
  const formatOL = (g) => (format === "label" ? `Grade ${g}` : g);

  return (
    <>
      <select
        className={className}
        style={style}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
      >
        {allLabel && <option value={allLabel}>{allLabel}</option>}
        {!allLabel && placeholder !== undefined && <option value="">{placeholder}</option>}
        <optgroup label="O/L">
          {OL_GRADES.map((g) => (
            <option key={g} value={formatOL(g)}>
              {`Grade ${g}`}
            </option>
          ))}
        </optgroup>
        <optgroup label="A/L">
          {alBatches.map((batch) => (
            <option key={batch} value={batch}>
              {batch}
            </option>
          ))}
        </optgroup>
      </select>

      {showClassType && isALBatch(value) && (
        <select
          className={className}
          style={style}
          value={classType || ""}
          onChange={(e) => onClassTypeChange && onClassTypeChange(e.target.value)}
        >
          <option value="">Select class type</option>
          {CLASS_TYPES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      )}
    </>
  );
}

export default GradeFilterSelect;
