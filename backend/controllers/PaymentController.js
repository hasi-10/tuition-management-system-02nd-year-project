const Payment = require("../models/Payment");
const Counter = require("../models/Counter");
const Enrollment = require("../models/Enrollment/enrollment");
const Teacher = require("../models/Teacher/teacher");
const stripe = require("../config/stripe");
const driveStorage = require("../utils/driveStorage");
const {
  getMonthEndExpiry,
  getStudentPaymentStatus,
  getCourseStatusesForStudent,
  getPaymentStatusMap,
} = require("../utils/paymentAccessService");

// Card payment methods need no admin review — they complete instantly.
// Everything else (Bank Deposit) starts Pending until an admin approves it.
const CARD_METHODS = ["Credit Card", "Debit Card"];

// Stripe PaymentIntent amounts are integers in the smallest currency unit
// (cents), and the app displays/collects amounts in Sri Lankan Rupees.
const STRIPE_CURRENCY = "lkr";
const toStripeAmount = (amount) => Math.round(Number(amount) * 100);

// =================================
// CREATE STRIPE PAYMENT INTENT (Credit/Debit Card only)
// =================================
const createPaymentIntent = async (req, res) => {
  try {
    const { amount } = req.body;

    if (!amount || Number(amount) <= 0) {
      return res.status(400).json({
        success: false,
        message: "A valid amount is required.",
      });
    }

    // Card Elements + confirmCardPayment() always confirm as a "card" payment
    // method, so the intent is created for that type explicitly rather than
    // via automatic_payment_methods (which is meant for the unified PaymentElement).
    const paymentIntent = await stripe.paymentIntents.create({
      amount: toStripeAmount(amount),
      currency: STRIPE_CURRENCY,
      payment_method_types: ["card"],
    });

    res.json({
      success: true,
      clientSecret: paymentIntent.client_secret,
    });
  } catch (error) {
    console.log("====== STRIPE PAYMENT INTENT ERROR ======");
    console.log(error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Shared by the card auto-success path (savePayment) and the bank-deposit
// admin-approval path (approvePayment) so enrollment creation only lives
// in one place. Idempotent: reuses an existing Active enrollment for the
// same student/course instead of creating a duplicate.
const createEnrollmentForPayment = async (payment) => {
  // activeUntil follows the SAME month-end rule as payment.expiryDate.
  //
  // This used to be `activeFrom + 30 days`, which created a second,
  // contradictory expiry: a payment for August approved on 30 August
  // expired 31 August by the payment rule but 29 September by this one.
  // Access is decided from the payment rule (paymentAccessService), so the
  // 30-day value was both wrong and invisible — it silently fed
  // Enrollment.status, which teacher/admin lists and the timetable read.
  // There is now exactly one expiry rule in the system.
  const expiry = getMonthEndExpiry(payment.paymentMonth, payment.paymentYear);

  // Deliberately NOT filtered on status: "Active". A student renewing after
  // their previous month lapsed has an Expired row for this course, and
  // matching only Active ones created a SECOND enrollment for the same
  // student/course every time someone came back after a gap. Matching on
  // student+course means there is only ever one row per pair, reactivated
  // as needed. Sorted so pre-existing duplicates resolve to the newest.
  let enrollment = await Enrollment.findOne({
    studentId: payment.studentId,
    courseId: payment.courseId,
  }).sort({ activeUntil: -1 });

  if (!enrollment) {
    enrollment = new Enrollment({
      studentId: payment.studentId,
      courseId: payment.courseId,
      paymentId: payment._id,
      activeFrom: new Date(),
      activeUntil: expiry,
      status: "Active",
    });

    await enrollment.save();
    return enrollment;
  }

  // Renewal. Extend the window to the newly paid month — never shorten it,
  // so settling an older month's bill cannot revoke access already paid for.
  if (expiry && (!enrollment.activeUntil || expiry > enrollment.activeUntil)) {
    enrollment.activeUntil = expiry;
    enrollment.paymentId = payment._id;
  }

  // Reactivate if the row had been swept to Expired but the (possibly
  // extended) window now reaches into the future.
  if (enrollment.activeUntil && enrollment.activeUntil >= new Date()) {
    enrollment.status = "Active";
  }

  await enrollment.save();
  return enrollment;
};

// =================================
// SAVE ONLINE PAYMENT
// =================================
const savePayment = async (req, res) => {
  console.log("🔥 savePayment called");

  try {
    console.log("====== PAYMENT REQUEST ======");
    console.log(req.body);

    // Today's date (YYYYMMDD)
    const today = new Date();
    const datePart =
      today.getFullYear().toString() +
      String(today.getMonth() + 1).padStart(2, "0") +
      String(today.getDate()).padStart(2, "0");

    // Get next sequence number
    const counter = await Counter.findByIdAndUpdate(
      "paymentReceipt",
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    );

    // Format 000001
    const sequence = String(counter.seq).padStart(6, "0");

    // Final Receipt Number
    const receiptNumber = `OGR-PAY-${datePart}-${sequence}`;

    // Card payments complete immediately with no admin step; bank deposits
    // stay Pending until an admin reviews the uploaded slip.
    const isCardPayment = CARD_METHODS.includes(req.body.paymentMethod);

    // Never trust the client's word that a card payment "succeeded" — verify
    // the PaymentIntent with Stripe itself before granting Success/enrollment.
    // This is the one thing that actually replaced the old simulated flow.
    if (isCardPayment) {
      const { stripePaymentIntentId, amount } = req.body;

      if (!stripePaymentIntentId) {
        return res.status(400).json({
          success: false,
          message: "Missing Stripe payment confirmation.",
        });
      }

      const intent = await stripe.paymentIntents.retrieve(stripePaymentIntentId);

      if (intent.status !== "succeeded") {
        return res.status(400).json({
          success: false,
          message: "Stripe payment was not successful.",
        });
      }

      if (intent.amount !== toStripeAmount(amount)) {
        return res.status(400).json({
          success: false,
          message: "Payment amount does not match the Stripe charge.",
        });
      }
    }

    const payment = new Payment({
      ...req.body,
      receiptNumber,
      status: isCardPayment ? "Success" : "Pending",
      // Card payments grant access immediately (no admin step) — set the
      // same approvedDate/expiryDate pair approvePayment sets for a bank
      // deposit, so access control treats both paths identically.
      ...(isCardPayment
        ? {
            approvedDate: new Date(),
            expiryDate: getMonthEndExpiry(req.body.paymentMonth, req.body.paymentYear),
          }
        : {}),
    });

    await payment.save();

    let enrollment = null;
    if (isCardPayment) {
      enrollment = await createEnrollmentForPayment(payment);
    }

    res.status(201).json({
      success: true,
      message: "Payment Saved Successfully",
      data: payment,
      enrollment,
    });

  } catch (error) {
    console.log("====== PAYMENT ERROR ======");
    console.log(error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// =================================
// UPLOAD BANK PAYMENT SLIP
// =================================
const uploadPaymentSlip = async (req, res) => {
  try {
    console.log("BODY:", req.body);
    console.log("FILE:", req.file);

    const payment = await Payment.findOne({
      email: req.body.email,
      teacherId: req.body.teacherId,
      subject: req.body.subject,
      status: "Pending",
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found",
      });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, message: "No slip file uploaded" });
    }

    // Phase 2: the slip goes to Google Drive rather than backend/uploads/.
    // Uploaded and VERIFIED before MongoDB is touched, so a Drive failure
    // leaves the payment record exactly as it was instead of pointing at a
    // file that does not exist.
    let stored;
    try {
      stored = await driveStorage.storeFile({
        buffer: req.file.buffer,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        folder: "paymentSlips",
        ownerId: payment.studentId,
        recordId: payment._id,
        kind: "payment-slip",
      });
    } catch (driveErr) {
      console.log("[payment/upload-slip] Drive upload failed:", driveErr.message);
      return res.status(502).json({
        success: false,
        message: "Unable to upload the bank slip to Google Drive. Please try again.",
      });
    }

    payment.bankName = req.body.bankName;
    payment.accountNumber = req.body.accountNumber;
    // Both are written: slipFile is what the resolver reads, and slipImage
    // stays populated for every legacy reader (and for the viewer's PDF
    // detection, which keys off the extension).
    payment.slipFile = stored.meta;
    payment.slipImage = stored.fileName;

    await payment.save();

    res.status(200).json({
      success: true,
      message: "Bank Slip Uploaded Successfully",
      data: payment,
    });

  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// =================================
// GET STUDENT COURSES
// =================================
const getStudentCourses = async (req, res) => {
  try {
    const email = req.params.email;
    const courses = await Payment.find({ email });
    res.json(courses);
  } catch (error) {
    console.log(error);
    res.status(500).json({
      message: error.message,
    });
  }
};

// =================================
// GET ALL PAYMENTS
// =================================
const getAllPayments = async (req, res) => {
  try {
    const payments = await Payment.find().sort({ createdAt: -1 });
    res.json(payments);
  } catch (error) {
    console.log(error);
    res.status(500).json({
      message: error.message,
    });
  }
};

// =================================
// GET PAYMENTS FOR A TEACHER (Teacher Dashboard "Payments" page)
// =================================
const getPaymentsByTeacher = async (req, res) => {
  try {
    // A teacher may only read their OWN payment records. Before this, the
    // :teacherId in the URL was trusted blindly, so changing it returned
    // another teacher's payments (and therefore their monthly documents).
    // Resolved from the verified JWT, never from the URL.
    //
    // Admins are deliberately exempt so existing admin tooling is unchanged,
    // and any other role falls through to the same 403.
    if (!req.user || req.user.role !== "admin") {
      const teacher = await Teacher.findOne({ userId: req.user?.id }, { _id: 1 }).lean();
      if (!teacher || String(teacher._id) !== String(req.params.teacherId)) {
        return res.status(403).json({
          success: false,
          message: "You can only view your own payment records.",
        });
      }
    }

    const payments = await Payment.find({ teacherId: req.params.teacherId }).sort({
      createdAt: -1,
    });

    res.json({
      success: true,
      data: payments,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};









// =================================
// APPROVE PAYMENT & ENROLL STUDENT
// =================================
const approvePayment = async (req, res) => {
  console.log("approvePayment called");

  try {
    const payment = await Payment.findById(req.params.id);

    if (!payment) {
      return res.status(404).json({
        message: "Payment not found",
      });
    }

    if (payment.status !== "Pending") {
      return res.status(400).json({
        success: false,
        message: `Payment is already ${payment.status} and cannot be approved again.`,
      });
    }

    const enrollment = await createEnrollmentForPayment(payment);

    payment.status = "Approved";
    payment.approvedDate = new Date();
    payment.expiryDate = getMonthEndExpiry(payment.paymentMonth, payment.paymentYear);
    await payment.save();

    console.log("Enrollment Created Successfully");
    console.log(enrollment);

    res.json({
      success: true,
      message: "Payment Approved Successfully",
      payment,
      enrollment,
    });

  } catch (error) {

    console.log(error);

    res.status(500).json({
      success: false,
      message: error.message,
    });

  }
};





// =================================
// REJECT PAYMENT
// =================================
const rejectPayment = async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id);

    if (!payment) {
      return res.status(404).json({
        message: "Payment not found",
      });
    }

    if (payment.status !== "Pending") {
      return res.status(400).json({
        success: false,
        message: `Payment is already ${payment.status} and cannot be rejected.`,
      });
    }

    payment.status = "Rejected";
    await payment.save();

    res.json({
      success: true,
      message: "Payment Rejected",
      payment,
    });

  } catch (error) {
    console.log(error);
    res.status(500).json({
      message: error.message,
    });
  }
};

// =================================
// GET PAYMENT BY ID
// =================================
const getPaymentById = async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id);

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Payment not found",
      });
    }

    res.json(payment);

  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// =================================
// MONTHLY PAYMENT STATUS INDICATOR
// =================================
// GET /api/payment/status/:studentId — one student's current status
// (Student's own "Monthly Payment" widget; also usable ad hoc by a
// teacher/admin page for a single student). Reuses the same
// paymentAccessService.js the access-control middleware is built on —
// nothing here re-derives the Active/Expired/Pending/Rejected rule.
const getPaymentStatus = async (req, res) => {
  try {
    const result = await getStudentPaymentStatus({ studentId: req.params.studentId });
    res.json({ success: true, data: result });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/payment/status-all — every student who has at least one
// payment record, mapped to their current status. Powers the Admin
// Students list/filter, the Admin Dashboard summary cards, and the
// Teacher Students table — one query instead of one-per-student.
const getAllPaymentStatuses = async (req, res) => {
  try {
    const map = await getPaymentStatusMap();
    res.json({ success: true, data: map });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/payment/course-status/:studentId — one status per course the
// student has ever paid for (the payment system is per-course, not
// per-student). This is what My Courses and the Student Dashboard's
// Payment Summary are built on.
const getStudentCourseStatuses = async (req, res) => {
  try {
    const courses = await getCourseStatusesForStudent(req.params.studentId);
    res.json({ success: true, data: courses });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = {
  createPaymentIntent,
  savePayment,
  uploadPaymentSlip,
  getStudentCourses,
  getAllPayments,
  getPaymentsByTeacher,
  getPaymentById,
  approvePayment,
  rejectPayment,
  getPaymentStatus,
  getAllPaymentStatuses,
  getStudentCourseStatuses,
};