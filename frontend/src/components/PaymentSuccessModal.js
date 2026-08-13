import React from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle, Download, HourglassSplit, HouseDoor, Printer, XLg } from "react-bootstrap-icons";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

function PaymentSuccessModal({ payment, onClose }) {
  const navigate = useNavigate();
  // Card payments complete instantly ("Success"); bank deposits stay "Pending"
  // until an admin reviews the uploaded slip — the confirmation screen should
  // say so instead of always claiming the payment is already complete.
  const isPending = payment.status === "Pending";

  const downloadReceipt = () => {
    const doc = new jsPDF();

    doc.setFontSize(22);
    doc.text("O'Guru Online Institute", 20, 20);

    doc.setFontSize(18);
    doc.text("PAYMENT RECEIPT", 20, 35);

    autoTable(doc, {
      startY: 50,
      body: [
        ["Receipt No", payment.receiptNumber || "N/A"],
        ["Student", `${payment.firstName || ""} ${payment.lastName || ""}`],
        ["Email", payment.email || "N/A"],
        ["Teacher", payment.teacher || "N/A"],
        ["Subject", payment.subject || "N/A"],
        ["Grade", payment.grade || "N/A"],
        ["Payment Method", payment.paymentMethod || "N/A"],
        ["Amount", `Rs. ${payment.amount || 0}`],
        ["Status", payment.status || "PAID"],
        ["Date", payment.createdAt ? new Date(payment.createdAt).toLocaleString() : new Date().toLocaleString()],
      ],
    });

    doc.setFontSize(12);
    doc.text("Thank you for choosing O'Guru Online Institute.", 20, 250);
    doc.text("This receipt is computer generated.", 20, 258);
    doc.text(`Status : ${(payment.status || "PENDING").toUpperCase()}`, 20, 266);

    doc.save(`PaymentReceipt-${payment.receiptNumber || Date.now()}.pdf`);
  };

  const handlePrintReceipt = () => {
    window.print();
  };

  const goToDashboard = () => {
    onClose();
    navigate("/studentdashboard");
  };

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) goToDashboard();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1050,
        background: "rgba(15,23,42,0.55)",
        backdropFilter: "blur(3px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
    >
      <div
        className="card border-0 shadow-lg rounded-4 overflow-hidden"
        style={{ background: "#ffffff", width: "100%", maxWidth: "560px", maxHeight: "92vh", overflowY: "auto" }}
      >
        <button
          onClick={goToDashboard}
          className="d-flex align-items-center justify-content-center border-0 position-absolute"
          style={{ width: "32px", height: "32px", borderRadius: "50%", background: "#f1f5f9", color: "#0f172a", top: "16px", right: "16px", zIndex: 2 }}
        >
          <XLg size={13} />
        </button>

        <div className="card-body p-5">
          {/* Status Icon */}
          <div className="text-center mb-4">
            <div
              className="d-inline-flex align-items-center justify-content-center rounded-circle"
              style={{
                width: "80px",
                height: "80px",
                background: isPending
                  ? "linear-gradient(135deg, #f59e0b, #d97706)"
                  : "linear-gradient(135deg, #10b981, #059669)",
                boxShadow: isPending
                  ? "0 8px 30px rgba(245, 158, 11, 0.3)"
                  : "0 8px 30px rgba(16, 185, 129, 0.3)",
              }}
            >
              {isPending ? (
                <HourglassSplit size={36} color="#ffffff" />
              ) : (
                <CheckCircle size={40} color="#ffffff" />
              )}
            </div>
          </div>

          {/* Status Message */}
          <div className="text-center mb-4">
            <h2 className="fw-bold mb-2" style={{ color: "#0f172a" }}>
              {isPending ? "Payment Submitted!" : "Payment Successful!"}
            </h2>
            <p className="text-muted mb-0" style={{ fontSize: "15px" }}>
              {isPending
                ? "Your bank deposit slip has been submitted and is pending admin verification. You'll get course access once it's approved."
                : "Your payment has been completed successfully."}
            </p>
          </div>

          {/* Payment Summary Header */}
          <div className="mb-3">
            <h6 className="fw-bold" style={{ color: "#0f172a", fontSize: "14px" }}>
              Payment Summary
            </h6>
          </div>

          {/* Payment Details Card */}
          <div
            className="p-4 rounded-3 mb-4"
            style={{
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
            }}
          >
            <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom" style={{ borderColor: "#e2e8f0 !important" }}>
              <span className="text-muted" style={{ fontSize: "13px" }}>
                Receipt Number
              </span>
              <span className="fw-bold" style={{ color: "#0f172a", fontSize: "13px" }}>
                {payment.receiptNumber || "N/A"}
              </span>
            </div>

            <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom" style={{ borderColor: "#e2e8f0 !important" }}>
              <span className="text-muted" style={{ fontSize: "13px" }}>
                Payment Method
              </span>
              <span className="fw-bold" style={{ color: "#0f172a", fontSize: "13px" }}>
                {payment.paymentMethod || "N/A"}
              </span>
            </div>

            <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom" style={{ borderColor: "#e2e8f0 !important" }}>
              <span className="text-muted" style={{ fontSize: "13px" }}>
                Teacher
              </span>
              <span className="fw-bold" style={{ color: "#0f172a", fontSize: "13px" }}>
                {payment.teacher || "N/A"}
              </span>
            </div>

            <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom" style={{ borderColor: "#e2e8f0 !important" }}>
              <span className="text-muted" style={{ fontSize: "13px" }}>
                Subject
              </span>
              <span className="fw-bold" style={{ color: "#0f172a", fontSize: "13px" }}>
                {payment.subject || "N/A"}
              </span>
            </div>

            <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom" style={{ borderColor: "#e2e8f0 !important" }}>
              <span className="text-muted" style={{ fontSize: "13px" }}>
                Grade
              </span>
              <span className="fw-bold" style={{ color: "#0f172a", fontSize: "13px" }}>
                {payment.grade || "N/A"}
              </span>
            </div>

            <div className="d-flex justify-content-between align-items-center">
              <span className="text-muted" style={{ fontSize: "13px" }}>
                Amount
              </span>
              <span className="fw-bold" style={{ color: "#059669", fontSize: "20px" }}>
                Rs. {payment.amount || 0}
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="row g-3">
            <div className="col-md-6">
              <button
                className="btn w-100 py-2 rounded-pill fw-bold d-flex align-items-center justify-content-center gap-2"
                style={{ background: "#f1f5f9", color: "#0f172a", border: "1px solid #e2e8f0" }}
                onClick={downloadReceipt}
              >
                <Download size={16} />
                Download Receipt
              </button>
            </div>

            <div className="col-md-6">
              <button
                className="btn w-100 py-2 rounded-pill fw-bold d-flex align-items-center justify-content-center gap-2"
                style={{ background: "#f1f5f9", color: "#0f172a", border: "1px solid #e2e8f0" }}
                onClick={handlePrintReceipt}
              >
                <Printer size={16} />
                Print Receipt
              </button>
            </div>

            <div className="col-12">
              <button
                className="btn w-100 py-2 rounded-pill fw-bold d-flex align-items-center justify-content-center gap-2"
                style={{ background: "linear-gradient(135deg, #4f46e5, #6366f1)", color: "#ffffff", border: "none" }}
                onClick={goToDashboard}
              >
                <HouseDoor size={16} />
                Go to Dashboard
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Print Styles */}
      <style>
        {`
          @media print {
            body * {
              visibility: hidden;
            }
            .card, .card * {
              visibility: visible;
            }
            .card {
              position: absolute;
              left: 0;
              top: 0;
              width: 100%;
              box-shadow: none !important;
              border: 1px solid #e2e8f0 !important;
            }
            .btn, .btn * {
              display: none !important;
            }
            .card-body {
              padding: 40px !important;
            }
          }
        `}
      </style>
    </div>
  );
}

export default PaymentSuccessModal;
