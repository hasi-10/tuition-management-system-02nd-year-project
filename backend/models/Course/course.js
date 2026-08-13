const mongoose = require("mongoose");

const courseSchema = new mongoose.Schema(
{
    teacherId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "teacher",
        required: true,
    },

    // NEW
    teacherName: {
        type: String,
        required: true,
    },

    subject: {
        type: String,
        required: true,
        trim: true,
    },

    grade: {
        type: String,
        required: true,
        trim: true,
    },

    // only set for A/L courses (grade holds a batch label, e.g. "2027 A/L Batch")
    classType: {
        type: String,
        enum: ["Theory", "Revision", "Paper Class", null],
        default: null,
    },

    day: {
        type: String,
        required: true,
    },

    startTime: {
        type: String,
        required: true,
    },

    endTime: {
        type: String,
        required: true,
    },

    monthlyFee: {
        type: Number,
        required: true,
    },

    // NEW
    meetingLink: {
        type: String,
        default: "",
    },

    // teacher-controlled: closing this blocks the join endpoint even
    // during a live session's time window
    meetingOpen: {
        type: Boolean,
        default: true,
    },

    // NEW
    description: {
        type: String,
        default: "",
    },

    isActive: {
        type: Boolean,
        default: true,
    },

},
{
    timestamps: true,
});

module.exports = mongoose.model("Course", courseSchema);