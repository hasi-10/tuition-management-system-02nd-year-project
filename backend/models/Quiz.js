const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema({
  question: {
    type: String,
    required: true,
  },

  optionA: String,

  optionB: String,

  optionC: String,

  optionD: String,

  correctAnswer: {
    type: String,
    required: true,
  },

  marks: {
    type: Number,
    default: 1,
  },
});

const quizSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
    },

    description: {
      type: String,
      default: "",
    },

teacherId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "Teacher",
  required: true,
},
teacherName: {
  type: String,
  required: true,
},
classId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "Class",
  default: null,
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

// only set for A/L quizzes (grade holds a batch label, e.g. "2027 A/L Batch")
classType: {
  type: String,
  enum: ["Theory", "Revision", "Paper Class", null],
  default: null,
},

    duration: {
      type: Number,
      required: true,
    },

    dueDate: {
      type: Date,
      required: true,
    },

    status: {
      type: String,
      enum: ["Active", "Expired"],
      default: "Active",
    },

    totalMarks: {
      type: Number,
      default: 0,
    },

    // Both Teacher and Admin can create a quiz — this records which one
    // actually did, without a separate Admin quiz model/collection.
    // Fully optional (no required sub-fields): the existing Teacher
    // create-quiz flow never sends this and must keep working unchanged —
    // every quiz without it is simply treated as teacher-created (the
    // "teacher" default), exactly matching today's reality.
    createdBy: {
      role: { type: String, enum: ["teacher", "admin"], default: "teacher" },
      userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      name: { type: String, default: "" },
    },

    questions: [questionSchema],
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Quiz", quizSchema);