const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {

    firstName: {
      type: String,
      required: true,
    },
lastName: {
  type: String,
  default: "",
},

    email: {
      type: String,
      required: true,
    },

    phone: {
      type: String,
      required: true,
    },

    teacher: {
      type: String,
      required: true,
    },
    teacherName: {
  type: String,
},

    subject: {
      type: String,
      required: true,
    },

    grade: {
      type: String,
      required: true,
    },

    // only set for A/L payments (grade holds a batch label, e.g. "2027 A/L Batch")
    classType: {
      type: String,
      enum: ["Theory", "Revision", "Paper Class", null],
      default: null,
    },

    paymentMethod: {
      type: String,
      required: true,
    },

    amount: {
      type: Number,
      required: true,
    },

receiptNumber: {
    type: String,
    unique: true,
},

// Stripe PaymentIntent id for Credit/Debit Card payments — the real
// transaction id from the gateway, proven against Stripe before the
// payment is ever saved as "Success". Empty for Bank Deposit payments.
stripePaymentIntentId: {
  type: String,
  default: "",
},


    status: {
  // Success = card payment, auto-completed with no admin step.
  // Pending/Approved/Rejected = bank deposit awaiting/after admin review.
  type: String,
  enum: ["Pending", "Success", "Approved", "Rejected"],
  default: "Pending",
},

bankName: {
  type: String,
  default: "",
},

accountNumber: {
  type: String,
  default: "",
},

// The historical field: a bare filename in backend/uploads/. KEPT and still
// written, so every existing reader keeps working during the Drive migration.
slipImage: {
  type: String,
  default: "",
},

// Google Drive metadata for the same slip (Phase 2). Additive: a payment
// without this block behaves exactly as it always has, served from the local
// filename above. storageProvider is what decides which one is used, and
// routes/fileRoutes.js already read this block — it simply had nothing to read
// until now.
//
// Identical in shape to StudentProfile.profileImageFile and
// Teacher.profileImageFile, so there is one storage representation system-wide.
slipFile: require("../utils/driveStorage").driveFileSchema(mongoose),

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
paymentMonth: {
    type: String,
    required: true,
},

paymentYear: {
    type: Number,
    required: true,
},

courseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Course",
    required: true,
},

// ---- Monthly Payment Access Control ----
// Set together, once, the moment a payment first becomes Success/Approved
// (savePayment for card payments, approvePayment for admin-reviewed bank
// deposits) — never touched again after that. expiryDate is the last
// instant of the month this payment actually covers (paymentMonth/
// paymentYear), NOT 30 days from approval — a student who pays late in
// the month still only gets access through that same calendar month.
// Both default to null so every pre-existing Payment document (created
// before this feature existed) keeps working unchanged; utils/
// paymentAccessService.js falls back to computing the same value on the
// fly for any older Approved/Success payment that has neither set.
approvedDate: {
  type: Date,
  default: null,
},

expiryDate: {
  type: Date,
  default: null,
},

  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Payment", paymentSchema);