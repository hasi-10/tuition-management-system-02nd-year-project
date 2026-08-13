const fs = require("fs");
const { isALBatch } = require("../utils/classLevels");

// Phase 2: verifies the upload pipeline end-to-end (multipart -> disk).
// Nothing is persisted to MongoDB and nothing is sent to YouTube here —
// that wiring is a later phase. Uploaded files are removed again whenever
// validation fails so a rejected request never leaves orphaned files behind.
const cleanupFiles = (files) => {
  if (!files) return;
  Object.values(files)
    .flat()
    .forEach((file) => {
      fs.unlink(file.path, () => {});
    });
};

const uploadRecording = async (req, res) => {
  try {
    const { title, description, subject, grade, classType } = req.body;
    const video = req.files?.video?.[0];
    const thumbnail = req.files?.thumbnail?.[0];

    const errors = {};
    if (!video) errors.video = "Video file is required.";
    if (!title || !title.trim()) errors.title = "Title is required.";
    if (!subject || !subject.trim()) errors.subject = "Subject is required.";
    if (!grade || !grade.trim()) errors.grade = "Grade is required.";
    if (isALBatch(grade) && (!classType || !classType.trim())) {
      errors.classType = "Class is required.";
    }

    if (Object.keys(errors).length > 0) {
      cleanupFiles(req.files);
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors,
      });
    }

    res.json({
      success: true,
      message: "Recording received successfully",
      data: {
        title,
        description: description || "",
        subject,
        grade,
        classType: classType || null,
        videoFile: video.filename,
        thumbnailFile: thumbnail ? thumbnail.filename : null,
      },
    });
  } catch (err) {
    console.log(err);
    cleanupFiles(req.files);
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
};

module.exports = { uploadRecording };
