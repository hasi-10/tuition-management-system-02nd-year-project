import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { XLg, PersonCircle } from "react-bootstrap-icons";
import API from "../services/api";
import profile from "../assets/profile.png";

const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
  slate: "#5b6478",
};

const TINT_navyFaint = "rgba(0,24,69,0.06)";

/**
 * StudentProfileModal
 *
 * Popup version of the old StudentProfile page. Fetches its own data, so it
 * only needs to be told when to show and how to close.
 *
 * Usage:
 *   const [showProfile, setShowProfile] = useState(false);
 *   <StudentProfileModal show={showProfile} onClose={() => setShowProfile(false)} />
 */
function StudentProfileModal({ show, onClose }) {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phone: "",
    grade: "",
    profileImage: "",
  });

  useEffect(() => {
    if (!show) return;
    const email = localStorage.getItem("email");
    if (!email) return;

    API.get(`/profile/${email}`)
      .then((res) => setFormData(res.data.data))
      .catch((error) => console.log(error));
  }, [show]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    if (show) document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [show, onClose]);

  if (!show) return null;

  const goToSettings = () => {
    onClose?.();
    navigate("/settings");
  };

  const detailRows = [
    { label: "Full Name", value: formData.fullName || "-" },
    { label: "Email Address", value: formData.email || "-" },
    { label: "Phone Number", value: formData.phone || "-" },
    { label: "Grade", value: formData.grade || "-" },
  ];

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1050,
        background: "rgba(0, 24, 69, 0.45)",
        backdropFilter: "blur(3px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="rounded-4 og-profile-modal"
        style={{
          background: COLORS.white,
          width: "100%",
          maxWidth: "440px",
          maxHeight: "90vh",
          overflowY: "auto",
          boxShadow: "0 24px 60px rgba(0,24,69,0.28)",
          animation: "profileModalPop 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
        }}
      >
        {/* Header */}
        <div
          className="position-relative text-center px-4 pt-5 pb-4"
          style={{
            background: `linear-gradient(180deg, #FFF6EA, #FFFFFF)`,
            borderRadius: "1rem 1rem 0 0",
          }}
        >
          <button
            onClick={onClose}
            aria-label="Close"
            className="og-profile-close d-flex align-items-center justify-content-center border-0 position-absolute"
            style={{
              top: "16px",
              right: "16px",
              width: "34px",
              height: "34px",
              borderRadius: "50%",
              background: TINT_navyFaint,
              color: COLORS.navy,
            }}
          >
            <XLg size={14} />
          </button>

          <img
            src={
              formData.profileImage
                ? `http://localhost:5000/uploads/${formData.profileImage}`
                : profile
            }
            alt="profile"
            className="rounded-circle mb-3"
            style={{ width: "96px", height: "96px", objectFit: "cover" }}
          />

          <h4 className="fw-bold mb-1" style={{ color: COLORS.navy }}>
            {formData.fullName || "-"}
          </h4>
          <div style={{ fontSize: "13px", color: COLORS.slate }}>Student</div>
        </div>

        {/* Details */}
        <div className="px-4 pb-4">
          <div className="d-flex align-items-center gap-2 mb-2 mt-2">
            <PersonCircle size={15} color={COLORS.primary} />
            <span className="fw-bold" style={{ fontSize: "13px", color: COLORS.navy }}>
              Personal Information
            </span>
          </div>

          {detailRows.map((row, i) => (
            <div
              key={i}
              className="d-flex justify-content-between align-items-center py-2"
              style={{
                borderBottom: i < detailRows.length - 1 ? `1px solid ${TINT_navyFaint}` : "none",
              }}
            >
              <span style={{ fontSize: "12.5px", color: COLORS.slate }}>{row.label}</span>
              <span className="fw-bold text-end" style={{ fontSize: "13.5px", color: COLORS.navy }}>
                {row.value}
              </span>
            </div>
          ))}

          <button
            className="og-profile-btn w-100 fw-bold rounded-pill border-0 mt-4"
            style={{
              background: COLORS.primary,
              color: COLORS.white,
              padding: "11px 24px",
              fontSize: "14px",
              boxShadow: "0 6px 16px rgba(255,146,4,0.30)",
            }}
            onClick={goToSettings}
          >
            Edit Details
          </button>
        </div>
      </div>

      <style>{`
        @keyframes profileModalPop {
          from { opacity: 0; transform: scale(0.94) translateY(8px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        .og-profile-close { transition: background 0.15s ease; }
        .og-profile-close:hover { background: rgba(0,24,69,0.12) !important; }
        .og-profile-btn { transition: transform 0.15s ease, opacity 0.15s ease; }
        .og-profile-btn:hover { transform: translateY(-1px); opacity: 0.92; }
      `}</style>
    </div>
  );
}

export default StudentProfileModal;
