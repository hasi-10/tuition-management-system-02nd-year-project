const mongoose = require("mongoose");

const submissionSchema = new mongoose.Schema(
  {
    quizId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Quiz",
      required: true,
    },

    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Teacher",
      required: true,
    },

    studentEmail: {
      type: String,
      required: true,
    },

    studentName: {
      type: String,
      required: true,
    },

    subject: {
      type: String,
      required: true,
    },

    grade: {
      type: String,
      required: true,
    },

    // only set for A/L submissions (grade holds a batch label, e.g. "2027 A/L Batch")
    classType: {
      type: String,
      enum: ["Theory", "Revision", "Paper Class", null],
      default: null,
    },

    answers: [
      {
        question: String,
        selectedAnswer: String,
        correctAnswer: String,
      },
    ],

    score: {
      type: Number,
      default: 0,
    },

    // "mm:ss" the student actually spent on the attempt — optional/default
    // "" so submissions made before this field existed just show as
    // unavailable, never break. QuizQuestions.js already computes this
    // value for its own post-submit summary screen; this only persists it.
    timeTaken: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Submission", submissionSchema);