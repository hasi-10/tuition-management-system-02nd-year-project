import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { loadStripe } from "@stripe/stripe-js";
import {
  Elements,
  CardNumberElement,
  CardExpiryElement,
  CardCvcElement,
  useStripe,
  useElements,
} from "@stripe/react-stripe-js";
import API from "../services/api";
import PaymentSuccessModal from "../components/PaymentSuccessModal";
import GradeFilterSelect from "../components/GradeFilterSelect";
import StudentSidebar from "../components/StudentSlidebar";
import StudentTopBar from "../components/StudentTopBar";
import { isALBatch } from "../utils/classLevels";

import {
  Person,
  CreditCard,
  CheckLg,
  Bank,
  ArrowLeft,
  Wallet,
  Shield,
  Calendar3,
  Mortarboard,
  BookHalf,
  ReceiptCutoff,
} from "react-bootstrap-icons";

// loadStripe() fetches https://js.stripe.com/v3 over the network. If that
// request fails — a dropped connection, DNS hiccup, offline laptop, an
// ad-blocker — the promise REJECTS. It used to be created here with nothing
// attached to it, so the rejection was unhandled and surfaced as an uncaught
// runtime error ("Failed to load Stripe.js") that blanked the whole app behind
// the dev error overlay, not just this page.
//
// Catching it turns that into a normal, recoverable state: the promise settles
// as null, <Elements> accepts null, and the page shows the message below.
// Nothing about a successful load changes — the same promise, key and Stripe
// flow as before.
const stripePromise = loadStripe(process.env.REACT_APP_STRIPE_PUBLISHABLE_KEY).catch((err) => {
  console.error("Stripe.js could not be loaded:", err?.message || err);
  return null;
});

// Brand palette — only these four colors are used anywhere in this file.
// Tints/muted tones are derived from navy/primary via opacity, never a new hue.
// Light-mode palette. The component shadows these names with a dark
// variant when the theme is dark (see PaymentForm), so every existing
// COLORS.* / TINT.* reference below switches with the theme automatically
// rather than needing a hundred individual edits.
const BASE_COLORS = {
  primary: "#FF9204", // orange
  navy: "#001845", // secondary 1
  bg: "#F8FAFC", // secondary 2
  white: "#FFFFFF", // secondary 3
};

// Dark counterpart. "navy" becomes the light INK colour here because in
// light mode navy is used for text and icons; "white" becomes the raised
// surface, and "bg" the page behind it — keeping every usage semantically
// correct after the swap.
const DARK_COLORS = {
  primary: "#FF9204",
  navy: "#eef3ff",
  bg: "#050d22",
  white: "#0b1b3d",
};

const DARK_TINT = {
  navyFaint: "rgba(255,255,255,0.06)",
  navyBorder: "rgba(255,255,255,0.14)",
  navyMuted: "rgba(255,255,255,0.64)",
  navyMuted2: "rgba(255,255,255,0.42)",
  orangeFaint: "rgba(255,146,4,0.14)",
  orangeSoft: "rgba(255,146,4,0.20)",
};

const BASE_TINT = {
  navyFaint: "rgba(0,24,69,0.06)", // subtle navy fill (icon circles, dividers)
  navyBorder: "rgba(0,24,69,0.12)", // borders
  navyMuted: "rgba(0,24,69,0.5)", // secondary text
  navyMuted2: "rgba(0,24,69,0.35)", // placeholder / hint text
  orangeFaint: "rgba(255,146,4,0.10)", // selected card / highlight bg
  orangeSoft: "rgba(255,146,4,0.15)", // icon circle bg
};

// Institute's bank deposit account — students deposit into this account.
const BANK_DETAILS = {
  bankName: "Sampath Bank PLC",
  branch: "Kiribathgoda Super Branch",
  payeeName: "SOLUTION INFINITY PVT LTD",
  accountNumber: "020010003750",
};

const MONTH_NUMBERS = {
  January: "01", February: "02", March: "03", April: "04",
  May: "05", June: "06", July: "07", August: "08",
  September: "09", October: "10", November: "11", December: "12",
};

// Stripe Elements render into their own iframe, styled via this option
// object rather than CSS classes — kept close to the form-control look.
const STRIPE_ELEMENT_OPTIONS = {
  style: {
    base: {
      fontSize: "14px",
      color: "#001845",
      "::placeholder": { color: "rgba(0,24,69,0.35)" },
    },
    invalid: { color: "#ef4444" },
  },
};

function PaymentForm() {
  // Theme comes from the same localStorage "theme" key every other student
  // page reads — one theme system, not a second one. Shadowing COLORS/TINT
  // here means every reference in this file below switches automatically.
  const darkMode = localStorage.getItem("theme") === "dark";
  const COLORS = darkMode ? DARK_COLORS : BASE_COLORS;
  const TINT = darkMode ? DARK_TINT : BASE_TINT;
  const navigate = useNavigate();
  const [teachers, setTeachers] = useState([]);
  const [formData, setFormData] = useState({
    classId: "",
    studentId: "",
    teacherId: "",
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    classType: "",
    teacher: "",
    teacherName: "",
    subject: "",
    grade: "",
    paymentMethod: "",
    amount: "",
    bankName: "",
    accountNumber: "",
    slipFile: null,
    paymentMonth: "",
    paymentYear: new Date().getFullYear(),
  });

  const [selectedTeacherId, setSelectedTeacherId] = useState(null);
  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [availableSchedules, setAvailableSchedules] = useState([]);
  const [completedPayment, setCompletedPayment] = useState(null);
  const [studentInfo, setStudentInfo] = useState({ fullName: "", profileImage: "" });
  const [cardProcessing, setCardProcessing] = useState(false);
  // Set by services/api.js's response interceptor right before it redirects
  // here after a protected request came back 403 "payment expired" — shown
  // once, then cleared, so it never reappears on a later, unrelated visit.
  const [accessMessage, setAccessMessage] = useState("");

  const stripe = useStripe();
  const elements = useElements();

  useEffect(() => {
    const redirectMessage = sessionStorage.getItem("paymentAccessMessage");
    if (redirectMessage) {
      setAccessMessage(redirectMessage);
      sessionStorage.removeItem("paymentAccessMessage");
    }
  }, []);

  useEffect(() => {
    const loadStudentProfile = async () => {
      try {
        const email = localStorage.getItem("email");
        const res = await API.get(`/profile/${email}`);

        console.log(res.data.data);

        const profile = res.data.data;

        console.log("Profile returned from API:");
        console.log(profile);
        console.log("Profile _id:", profile._id);

        setFormData((prev) => ({
          ...prev,
          studentId: profile.userId,
          firstName: profile.fullName || "",
          lastName: "",
          email: profile.email || "",
          phone: profile.phone || "",
        }));

        setStudentInfo({
          fullName: profile.fullName || "",
          profileImage: profile.profileImage || "",
        });
      } catch (error) {
        console.log(error.response?.data);
        console.log(error.response?.status);
        console.log(error.response?.config?.url);
      }
    };
    loadStudentProfile();
  }, []);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const loadCourses = async (grade, classType) => {
    try {
      const query = classType ? `?classType=${encodeURIComponent(classType)}` : "";
      const res = await API.get(`/courses/grade/${encodeURIComponent(grade)}${query}`);
      console.log("Courses:", res.data);
      setTeachers(res.data);
    } catch (err) {
      console.log(err);
    }
  };

  const handleFileChange = (e) => {
    setFormData({
      ...formData,
      slipFile: e.target.files[0],
    });
  };

  const isCardMethod =
    formData.paymentMethod === "Credit Card" || formData.paymentMethod === "Debit Card";

  const handlePayment = async () => {
    if (isCardMethod) {
      await handleCardPayment();
      return;
    }

    try {
      const paymentData = {
        studentId: formData.studentId,
        classId: formData.classId,
        teacherId: formData.teacherId,

        firstName: formData.firstName,
        lastName: formData.lastName,

        email: formData.email,
        phone: formData.phone,

        teacher: formData.teacher,
        teacherName: formData.teacherName,

        subject: formData.subject,
        grade: formData.grade,
        classType: isALBatch(formData.grade) ? formData.classType : null,

        paymentMethod: formData.paymentMethod,
        amount: formData.amount,

        bankName: formData.bankName,
        accountNumber: formData.accountNumber,
        courseId: formData.classId,

        paymentMonth: formData.paymentMonth,
        paymentYear: formData.paymentYear,
      };

      console.log("========== PAYMENT DATA ==========");
      console.log(paymentData);
      const res = await API.post("/payment", paymentData);
      localStorage.setItem("payment", JSON.stringify(res.data.data));
      setCompletedPayment(res.data.data);

      if (formData.paymentMethod === "Bank Deposit") {
        const formDataObj = new FormData();
        formDataObj.append("email", formData.email);
        formDataObj.append("teacherId", formData.teacherId);
        formDataObj.append("subject", formData.subject);
        formDataObj.append("grade", formData.grade);
        formDataObj.append("classType", isALBatch(formData.grade) ? formData.classType || "" : "");
        formDataObj.append("bankName", formData.bankName);
        formDataObj.append("accountNumber", formData.accountNumber);
        formDataObj.append("slip", formData.slipFile);
        await API.post("/payment/upload-slip", formDataObj);
      }
    } catch (error) {
      console.log(error);
      alert("Payment Failed");
    }
  };

  // Real Stripe flow: create a PaymentIntent, confirm it with the card
  // details entered into Stripe's own Elements (never touch raw card data
  // ourselves), and only tell the backend about it once Stripe has actually
  // succeeded. A failed or declined card never reaches /api/payment, so no
  // Payment record and no Enrollment get created for it.
  const handleCardPayment = async () => {
    if (!stripe || !elements) {
      alert("Payment system is still loading. Please try again in a moment.");
      return;
    }

    const cardNumberElement = elements.getElement(CardNumberElement);
    if (!cardNumberElement) {
      alert("Please enter your card details.");
      return;
    }

    setCardProcessing(true);
    try {
      const intentRes = await API.post("/payment/create-payment-intent", {
        amount: formData.amount,
      });
      const clientSecret = intentRes.data.clientSecret;

      const { error, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
        payment_method: {
          card: cardNumberElement,
          billing_details: {
            name: `${formData.firstName} ${formData.lastName}`.trim() || undefined,
            email: formData.email || undefined,
          },
        },
      });

      if (error) {
        alert(error.message || "Payment failed. Please check your card details and try again.");
        return;
      }

      if (paymentIntent.status !== "succeeded") {
        alert("Payment was not completed. Please try again.");
        return;
      }

      const paymentData = {
        studentId: formData.studentId,
        classId: formData.classId,
        teacherId: formData.teacherId,

        firstName: formData.firstName,
        lastName: formData.lastName,

        email: formData.email,
        phone: formData.phone,

        teacher: formData.teacher,
        teacherName: formData.teacherName,

        subject: formData.subject,
        grade: formData.grade,
        classType: isALBatch(formData.grade) ? formData.classType : null,

        paymentMethod: formData.paymentMethod,
        amount: formData.amount,
        courseId: formData.classId,

        paymentMonth: formData.paymentMonth,
        paymentYear: formData.paymentYear,

        stripePaymentIntentId: paymentIntent.id,
      };

      const res = await API.post("/payment", paymentData);
      localStorage.setItem("payment", JSON.stringify(res.data.data));
      setCompletedPayment(res.data.data);
    } catch (err) {
      console.log(err);
      alert(err.response?.data?.message || "Payment failed. Please try again.");
    } finally {
      setCardProcessing(false);
    }
  };

  const handleGradeChange = (grade) => {
    setFormData((prev) => ({
      ...prev,
      grade,
      classType: "",
      teacher: "",
      subject: "",
      amount: "",
    }));
    setSelectedTeacherId(null);

    if (grade && !isALBatch(grade)) {
      loadCourses(grade);
    }
  };

  const handleClassTypeChange = (classType) => {
    setFormData((prev) => ({
      ...prev,
      classType,
      teacher: "",
      subject: "",
      amount: "",
    }));
    setSelectedTeacherId(null);

    if (formData.grade && classType) {
      loadCourses(formData.grade, classType);
    }
  };

  const paymentMethods = [
    {
      id: "Credit Card",
      icon: CreditCard,
      label: "Credit card",
      desc: "Pay with credit card",
    },
    {
      id: "Debit Card",
      icon: CreditCard,
      label: "Debit card",
      desc: "Visa / MasterCard debit",
    },
    {
      id: "Bank Deposit",
      icon: Bank,
      label: "Bank deposit",
      desc: "Pay via bank transfer",
    },
  ];

  const studentName =
    `${formData.firstName || ""} ${formData.lastName || ""}`.trim() || "-";

  const dueDateLabel =
    formData.paymentMonth && formData.paymentYear
      ? `05/${MONTH_NUMBERS[formData.paymentMonth]}/${formData.paymentYear}`
      : "-";

  const detailRows = [
    { label: "Student", value: studentName },
    { label: "Teacher", value: formData.teacher || "-" },
    { label: "Subject", value: formData.subject || "-" },
    {
      label: "Grade",
      value: formData.grade
        ? formData.classType
          ? `${formData.grade} – ${formData.classType}`
          : formData.grade
        : "-",
    },
    {
      label: "Billing period",
      value:
        formData.paymentMonth || formData.paymentYear
          ? `${formData.paymentMonth || "-"} ${formData.paymentYear || ""}`
          : "-",
    },
    { label: "Payment method", value: formData.paymentMethod || "-" },
  ];

  return (
    <>
    <div className="d-flex" style={{ minHeight: "100vh", overflow: "hidden" }}>
      <StudentSidebar />
      <div
        className="flex-grow-1"
        style={{
          background: COLORS.bg,
          minHeight: "100vh",
          overflowY: "auto",
          height: "100vh",
        }}
      >
        <div className="px-5">
          <StudentTopBar
            darkMode={darkMode}
            student={studentInfo}
            title="Payment"
            subtitle="Select a teacher, review the details, then pay securely."
          />
        </div>

        {accessMessage && (
          <div className="px-5">
            <div className="alert alert-warning d-flex align-items-center gap-2 mb-0" role="alert">
              <Shield size={16} />
              {accessMessage}
            </div>
          </div>
        )}

    <div
      className="container-fluid py-4"
      style={{
        background: COLORS.bg,
      }}
    >
      <div className="container" style={{ maxWidth: "1320px" }}>

        <div className="row g-4">
          {/* Bank deposit account details — left sidebar (always visible) */}
          <div className="col-lg-3">
            <div
              className="rounded-4 p-4"
              style={{
                background: COLORS.white,
                boxShadow: "0 16px 40px rgba(0,24,69,0.08)",
              }}
            >
              <div className="d-flex align-items-center gap-2 mb-3">
                <div
                  className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                  style={{ width: "32px", height: "32px", background: TINT.navyFaint }}
                >
                  <Bank size={15} color={COLORS.navy} />
                </div>
                <span
                  className="fw-bold"
                  style={{ fontSize: "13px", color: COLORS.navy }}
                >
                  Deposit to this account
                </span>
              </div>

              {[
                { label: "Due Date", value: dueDateLabel },
                { label: "Bank Name", value: BANK_DETAILS.bankName },
                { label: "Branch", value: BANK_DETAILS.branch },
                { label: "Payee Name", value: BANK_DETAILS.payeeName },
                { label: "Account Number", value: BANK_DETAILS.accountNumber },
              ].map((row, i, arr) => (
                <div
                  key={i}
                  className="py-2"
                  style={{
                    borderBottom: i < arr.length - 1 ? `1px solid ${TINT.navyFaint}` : "none",
                  }}
                >
                  <div style={{ fontSize: "11px", color: TINT.navyMuted }}>{row.label}</div>
                  <div className="fw-bold" style={{ fontSize: "13px", color: COLORS.navy }}>
                    {row.value}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Main Card */}
          <div className="col-lg-9">
        <div
          className="rounded-4 overflow-hidden"
          style={{
            background: COLORS.white,
            boxShadow: "0 16px 40px rgba(0,24,69,0.08)",
          }}
        >
          <div className="p-4 p-lg-5">
            {/* Header */}
            <div className="d-flex align-items-center gap-3 mb-4">
              <div
                className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                style={{ width: "44px", height: "44px", background: TINT.navyFaint }}
              >
                <Wallet size={20} color={COLORS.navy} />
              </div>
              <div>
                <h2 className="fw-bold mb-0" style={{ color: COLORS.navy }}>
                  Complete payment
                </h2>
                <div style={{ fontSize: "13px", color: TINT.navyMuted }}>
                  Select a teacher, review the details, then pay securely.
                </div>
              </div>
            </div>

            <div className="row g-4">
              {/* Left Column - Grade & Teachers */}
              <div className="col-lg-4">
                <div className="p-4 rounded-4 h-100" style={{ background: COLORS.bg }}>
                  <StepLabel number="1" text="Select grade & teacher" />

                  <GradeFilterSelect
                    value={formData.grade}
                    onChange={handleGradeChange}
                    classType={formData.classType}
                    onClassTypeChange={handleClassTypeChange}
                    format="label"
                    placeholder="Choose grade"
                    className="form-select mb-4"
                    style={{
                      borderRadius: "10px",
                      border: `1px solid ${TINT.navyBorder}`,
                      padding: "10px 14px",
                      fontSize: "14px",
                    }}
                  />

                  <h6
                    className="fw-bold mb-3"
                    style={{ color: COLORS.navy, fontSize: "13px" }}
                  >
                    Available teachers
                  </h6>

                  {teachers.length === 0 ? (
                    <div className="text-center py-4">
                      <p
                        className="small mb-0"
                        style={{ color: TINT.navyMuted2 }}
                      >
                        Select a grade to see available teachers.
                      </p>
                    </div>
                  ) : (
                    <div className="d-flex flex-column gap-2">
                      {teachers.map((teacher) => {
                        const isSelected = selectedTeacherId === teacher._id;

                        return (
                          <div
                            key={teacher._id}
                            className="p-3 rounded-4 d-flex align-items-center justify-content-between"
                            style={{
                              background: isSelected ? TINT.orangeFaint : COLORS.white,
                              border: isSelected
                                ? `2px solid ${COLORS.primary}`
                                : `1px solid ${TINT.navyBorder}`,
                              cursor: "pointer",
                              transition: "all 0.15s",
                            }}
                            onClick={() => {
                              setSelectedTeacherId(teacher._id);
                              setSelectedTeacher(teacher);

                              setFormData((prev) => ({
                                ...prev,
                                classId: teacher._id,
                                teacherId: teacher.teacherId,
                                teacher: teacher.teacherName,
                                teacherName: teacher.teacherName,
                                subject: teacher.subject,
                                grade: teacher.grade,
                                classType: teacher.classType || prev.classType,
                                amount: teacher.monthlyFee,
                              }));
                            }}
                          >
                            <div className="d-flex align-items-center gap-3">
                              <div
                                className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
                                style={{
                                  width: "36px",
                                  height: "36px",
                                  background: isSelected ? COLORS.primary : TINT.navyFaint,
                                  color: isSelected ? COLORS.white : COLORS.navy,
                                  fontSize: "13px",
                                  fontWeight: 700,
                                }}
                              >
                                {teacher.teacherName?.charAt(0) || "T"}
                              </div>
                              <div>
                                <div
                                  className="fw-bold"
                                  style={{ fontSize: "14px", color: COLORS.navy }}
                                >
                                  {teacher.teacherName}
                                </div>
                                <div style={{ fontSize: "12px", color: TINT.navyMuted }}>
                                  {teacher.subject}
                                </div>
                                <div style={{ fontSize: "11px", color: TINT.navyMuted2 }}>
                                  {teacher.day} | {teacher.startTime} - {teacher.endTime}
                                </div>
                              </div>
                            </div>

                            <div className="text-end flex-shrink-0">
                              <div
                                className="fw-bold"
                                style={{ color: COLORS.navy, fontSize: "14px" }}
                              >
                                Rs. {teacher.monthlyFee}
                              </div>
                              {isSelected && (
                                <CheckLg color={COLORS.primary} size={14} />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Middle Column - Payment Details / Receipt */}
              <div className="col-lg-4">
                <div className="p-4 rounded-4 h-100" style={{ background: COLORS.bg }}>
                  <StepLabel number="2" text="Payment details" />

                  <div
                    className="rounded-4 p-3 mb-3"
                    style={{ background: COLORS.white, border: `1px solid ${TINT.navyBorder}` }}
                  >
                    <div className="d-flex align-items-center gap-2 mb-3">
                      <ReceiptCutoff size={16} color={COLORS.navy} />
                      <span
                        className="fw-bold"
                        style={{ fontSize: "13px", color: COLORS.navy }}
                      >
                        Summary
                      </span>
                    </div>

                    {detailRows.map((row, i) => (
                      <div
                        key={i}
                        className="d-flex justify-content-between align-items-center py-2"
                        style={{
                          borderBottom:
                            i < detailRows.length - 1
                              ? `1px solid ${TINT.navyFaint}`
                              : "none",
                        }}
                      >
                        <span style={{ fontSize: "12px", color: TINT.navyMuted }}>
                          {row.label}
                        </span>
                        <span
                          className="fw-bold text-end"
                          style={{
                            fontSize: "12.5px",
                            color: COLORS.navy,
                            maxWidth: "60%",
                          }}
                        >
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div
                    className="rounded-4 p-3 mb-3"
                    style={{ background: COLORS.white, border: `1px solid ${TINT.navyBorder}` }}
                  >
                    <div className="d-flex align-items-center gap-2 mb-2">
                      <Calendar3 size={14} color={COLORS.navy} />
                      <label
                        className="fw-bold mb-0"
                        style={{ fontSize: "12px", color: COLORS.navy }}
                      >
                        Payment month
                      </label>
                    </div>
                    <select
                      className="form-select form-select-sm mb-3"
                      name="paymentMonth"
                      value={formData.paymentMonth}
                      onChange={handleChange}
                      style={{ borderRadius: "8px" }}
                    >
                      <option value="">Select month</option>
                      <option>January</option>
                      <option>February</option>
                      <option>March</option>
                      <option>April</option>
                      <option>May</option>
                      <option>June</option>
                      <option>July</option>
                      <option>August</option>
                      <option>September</option>
                      <option>October</option>
                      <option>November</option>
                      <option>December</option>
                    </select>

                    <label
                      className="fw-bold mb-2"
                      style={{ fontSize: "12px", color: COLORS.navy }}
                    >
                      Payment year
                    </label>
                    <input
                      type="number"
                      className="form-control form-control-sm"
                      name="paymentYear"
                      value={formData.paymentYear}
                      onChange={handleChange}
                      placeholder="2026"
                      style={{ borderRadius: "8px" }}
                    />
                  </div>

                  <div
                    className="rounded-4 p-3 d-flex justify-content-between align-items-center"
                    style={{ background: TINT.navyFaint }}
                  >
                    <span
                      className="fw-bold"
                      style={{ fontSize: "13px", color: COLORS.navy }}
                    >
                      Monthly fee
                    </span>
                    <span
                      className="fw-bold"
                      style={{ color: COLORS.navy, fontSize: "20px" }}
                    >
                      Rs. {formData.amount || 0}
                    </span>
                  </div>

                  {!formData.teacher && (
                    <div className="mt-3 text-center">
                      <p className="small mb-0" style={{ color: TINT.navyMuted2 }}>
                        Select a grade and teacher to view course details.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column - Payment Method */}
              <div className="col-lg-4">
                <div className="p-4 rounded-4 h-100" style={{ background: COLORS.bg }}>
                  <StepLabel number="3" text="Payment method" />

                  <div className="d-flex flex-column gap-2 mb-3">
                    {paymentMethods.map((method) => {
                      const active = formData.paymentMethod === method.id;
                      return (
                        <div
                          key={method.id}
                          className="p-2 rounded-3 d-flex align-items-center"
                          style={{
                            background: active ? COLORS.white : "transparent",
                            border: active
                              ? `2px solid ${COLORS.primary}`
                              : `1px solid ${TINT.navyBorder}`,
                            cursor: "pointer",
                            transition: "all 0.15s",
                          }}
                          onClick={() =>
                            setFormData({ ...formData, paymentMethod: method.id })
                          }
                        >
                          <div
                            className="rounded-circle d-flex align-items-center justify-content-center me-2 flex-shrink-0"
                            style={{
                              width: "30px",
                              height: "30px",
                              background: active ? COLORS.primary : TINT.navyFaint,
                              color: active ? COLORS.white : COLORS.navy,
                            }}
                          >
                            <method.icon size={13} />
                          </div>
                          <div className="flex-grow-1" style={{ minWidth: 0 }}>
                            <div
                              className="fw-bold text-truncate"
                              style={{ fontSize: "12.5px", color: COLORS.navy }}
                            >
                              {method.label}
                            </div>
                            <div
                              className="text-truncate"
                              style={{ fontSize: "10.5px", color: TINT.navyMuted }}
                            >
                              {method.desc}
                            </div>
                          </div>
                          {active && <CheckLg color={COLORS.primary} size={13} />}
                        </div>
                      );
                    })}
                  </div>

                  {/* Card Details — real Stripe Elements, card data never
                      touches our own state or backend, only Stripe's iframe */}
                  {isCardMethod && (
                    <div className="mb-3">
                      <div className="mb-2">
                        <div
                          className="form-control form-control-sm d-flex align-items-center"
                          style={{ borderRadius: "8px", height: "38px" }}
                        >
                          <CardNumberElement
                            options={STRIPE_ELEMENT_OPTIONS}
                            className="w-100"
                          />
                        </div>
                      </div>
                      <div className="row g-2">
                        <div className="col-7">
                          <div
                            className="form-control form-control-sm d-flex align-items-center"
                            style={{ borderRadius: "8px", height: "38px" }}
                          >
                            <CardExpiryElement
                              options={STRIPE_ELEMENT_OPTIONS}
                              className="w-100"
                            />
                          </div>
                        </div>
                        <div className="col-5">
                          <div
                            className="form-control form-control-sm d-flex align-items-center"
                            style={{ borderRadius: "8px", height: "38px" }}
                          >
                            <CardCvcElement
                              options={STRIPE_ELEMENT_OPTIONS}
                              className="w-100"
                            />
                          </div>
                        </div>
                      </div>
                      <small style={{ fontSize: "10.5px", color: TINT.navyMuted2 }}>
                        <Shield size={11} className="me-1" />
                        Secured by Stripe. We never see or store your card details.
                      </small>
                    </div>
                  )}

                  {/* Bank Deposit */}
                  {formData.paymentMethod === "Bank Deposit" && (
                    <div className="mb-3">
                      <h6
                        className="fw-bold mb-2"
                        style={{ fontSize: "11.5px", color: TINT.navyMuted, letterSpacing: "0.4px" }}
                      >
                        YOUR DEPOSIT SLIP DETAILS
                      </h6>

                      <div className="mb-2">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Bank you deposited from"
                          name="bankName"
                          value={formData.bankName}
                          onChange={handleChange}
                          style={{ borderRadius: "8px" }}
                        />
                      </div>
                      <div className="mb-2">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Your account number"
                          name="accountNumber"
                          value={formData.accountNumber}
                          onChange={handleChange}
                          style={{ borderRadius: "8px" }}
                        />
                      </div>
                      <div>
                        <input
                          type="file"
                          className="form-control form-control-sm"
                          accept="image/*,.pdf"
                          onChange={handleFileChange}
                          style={{ borderRadius: "8px" }}
                        />
                        <small style={{ fontSize: "10px", color: TINT.navyMuted2 }}>
                          Upload payment slip
                        </small>
                      </div>
                    </div>
                  )}

                  {/* Online Banking */}
                  {formData.paymentMethod === "Online Banking" && (
                    <div
                      className="rounded-3 p-2 mb-3 d-flex align-items-center gap-2"
                      style={{ background: TINT.navyFaint, fontSize: "12px", color: COLORS.navy }}
                    >
                      <Shield size={14} />
                      Redirecting to bank's secure gateway
                    </div>
                  )}

                  <hr className="my-3" style={{ borderColor: TINT.navyBorder }} />

                  {/* Total */}
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <span className="fw-bold" style={{ color: COLORS.navy, fontSize: "14px" }}>
                      Total
                    </span>
                    <span
                      className="fw-bold"
                      style={{ color: COLORS.navy, fontSize: "20px" }}
                    >
                      Rs. {formData.amount || 0}
                    </span>
                  </div>

                  {/* Pay Now Button */}
                  <button
                    className="btn w-100 py-2 rounded-pill fw-bold border-0 d-flex align-items-center justify-content-center gap-2"
                    style={{
                      background: COLORS.primary,
                      color: COLORS.white,
                      fontSize: "14px",
                      boxShadow: "0 8px 20px rgba(255,146,4,0.30)",
                    }}
                    onClick={handlePayment}
                    disabled={!formData.amount || !formData.paymentMethod || cardProcessing}
                  >
                    <Wallet size={16} />
                    {cardProcessing ? "Processing..." : "Pay now"}
                  </button>

                  {/* Back Button */}
                  <button
                    className="btn w-100 mt-2 py-2 rounded-pill d-flex align-items-center justify-content-center gap-2 fw-bold"
                    onClick={() => navigate("/studentdashboard")}
                    style={{
                      background: COLORS.white,
                      color: COLORS.navy,
                      border: `1.5px solid ${TINT.navyBorder}`,
                      fontSize: "14px",
                    }}
                  >
                    <ArrowLeft size={14} />
                    Back
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      </div>
    </div>
    </div>
      </div>
    </div>

    {completedPayment && (
      <PaymentSuccessModal payment={completedPayment} onClose={() => setCompletedPayment(null)} />
    )}
    </>
  );
}

function StepLabel({ number, text }) {
  return (
    <div className="d-flex align-items-center gap-2 mb-3">
      <div
        className="d-flex align-items-center justify-content-center rounded-circle flex-shrink-0"
        style={{
          width: "22px",
          height: "22px",
          background: "#001845",
          color: "#FFFFFF",
          fontSize: "11px",
          fontWeight: 700,
        }}
      >
        {number}
      </div>
      <h6 className="fw-bold mb-0" style={{ color: "#001845", fontSize: "13px" }}>
        {text}
      </h6>
    </div>
  );
}

// PaymentForm uses useStripe()/useElements(), which only work inside an
// <Elements> provider — this wrapper is the actual page export.
function Payment() {
  // null = still loading, true/false = the outcome. Card payment is only
  // possible once Stripe.js is actually on the page.
  const [stripeReady, setStripeReady] = useState(null);

  useEffect(() => {
    let cancelled = false;
    stripePromise.then((stripe) => {
      if (!cancelled) setStripeReady(Boolean(stripe));
    });
    return () => { cancelled = true; };
  }, []);

  if (stripeReady === false) {
    return (
      <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "100vh", background: "#F8FAFC", padding: 24 }}>
        <div className="rounded-4 p-4 text-center" style={{ background: "#FFFFFF", border: "1px solid rgba(0,24,69,0.10)", maxWidth: 460 }}>
          <h5 className="fw-bold mb-2" style={{ color: "#001845" }}>Card payment is unavailable right now</h5>
          <p className="mb-3" style={{ fontSize: 13.5, color: "rgba(0,24,69,0.65)" }}>
            We couldn't reach Stripe to load the secure card form. This is usually a
            temporary network problem. Please check your connection and try again —
            or pay by bank deposit instead.
          </p>
          <div className="d-flex gap-2 justify-content-center flex-wrap">
            <button
              className="btn rounded-pill fw-bold px-4 border-0"
              style={{ background: "#FF9204", color: "#FFFFFF", fontSize: 13 }}
              onClick={() => window.location.reload()}
            >
              Try again
            </button>
            <button
              className="btn rounded-pill fw-bold px-4"
              style={{ background: "#F8FAFC", color: "#001845", border: "1px solid rgba(0,24,69,0.10)", fontSize: 13 }}
              onClick={() => window.location.assign("/payment-options")}
            >
              Pay by bank deposit
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <Elements stripe={stripePromise}>
      <PaymentForm />
    </Elements>
  );
}

export default Payment;