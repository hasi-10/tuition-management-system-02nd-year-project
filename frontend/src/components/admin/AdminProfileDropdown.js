import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import API from "../../services/api";
import {
  PersonCircle,
  ChevronDown,
  Person,
  Gear,
  BoxArrowRight,
  XLg,
  EnvelopeFill,
  TelephoneFill,
  ShieldLockFill,
  PencilSquare,
} from "react-bootstrap-icons";

const COLORS = {
  primary: "#FF9204",
  navy: "#001845",
  bg: "#F8FAFC",
  white: "#FFFFFF",
};

function AdminProfileDropdown({
  fullName = "Administrator",
  profileImage = "",
}) {
  const [showDropdown, setShowDropdown] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [adminData, setAdminData] = useState(null);

  const dropdownRef = useRef(null);

  const navigate = useNavigate();

  const openProfileModal = async () => {
    setShowDropdown(false);
    setShowProfileModal(true);
    setLoadingProfile(true);
    try {
      const email = localStorage.getItem("email");
      const res = await API.get(`/auth/profile/${email}`);
      setAdminData(res.data.data);
    } catch (err) {
      console.log(err);
    } finally {
      setLoadingProfile(false);
    }
  };

  useEffect(() => {
    function handleClickOutside(event) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target)
      ) {
        setShowDropdown(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);

    return () =>
      document.removeEventListener(
        "mousedown",
        handleClickOutside
      );
  }, []);

  return (
    <div
      className="position-relative"
      ref={dropdownRef}
    >
      <div
        className="d-flex align-items-center"
        style={{
          cursor: "pointer",
        }}
        onClick={() =>
          setShowDropdown(!showDropdown)
        }
      >
        {profileImage ? (
          <img
            src={profileImage}
            alt="profile"
            className="rounded-circle"
            width="55"
            height="55"
            style={{
              objectFit: "cover",
            }}
          />
        ) : (
          // Was bootstrap blue (#0d6efd), which is not in this project's
          // palette and clashed with the navy/orange top bar.
          <PersonCircle
            size={55}
            color="#141a2b"
          />
        )}

        <div className="ms-3">
          <h6 className="mb-0 fw-bold">
            {fullName}
          </h6>

          <small className="text-muted">
            Administrator
          </small>
        </div>

        <ChevronDown className="ms-3" />
      </div>

      {showDropdown && (
        <div
          className="card shadow border-0 position-absolute end-0 mt-3"
          style={{
            width: "230px",
            zIndex: 9999,
            borderRadius: "15px",
          }}
        >
          <div className="list-group list-group-flush">

            <button
              className="list-group-item list-group-item-action border-0 py-3"
              onClick={openProfileModal}
            >
              <Person className="me-3" />
              My Profile
            </button>

            <button
              className="list-group-item list-group-item-action border-0 py-3"
              onClick={() =>
                navigate("/admin-settings")
              }
            >
              <Gear className="me-3" />
              Settings
            </button>
<button
  className="btn btn-danger w-100 rounded-3 fw-bold py-2 mx-2 my-2"
  onClick={() => navigate("/")}
>
  <BoxArrowRight className="me-2" />
  Logout
</button>

          </div>
        </div>
      )}

      {showProfileModal && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowProfileModal(false);
          }}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1050,
            background: "rgba(0,24,69,0.35)",
            backdropFilter: "blur(2px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            className="rounded-4"
            style={{
              background: COLORS.white,
              width: "100%",
              maxWidth: "400px",
              boxShadow: "0 20px 50px rgba(0,24,69,0.25)",
              overflow: "hidden",
            }}
          >
            <div
              className="d-flex justify-content-between align-items-center px-4 py-3"
              style={{ borderBottom: "1px solid rgba(0,24,69,0.10)" }}
            >
              <h6 className="fw-bold mb-0" style={{ color: COLORS.navy }}>
                My profile
              </h6>
              <button
                onClick={() => setShowProfileModal(false)}
                className="d-flex align-items-center justify-content-center border-0"
                style={{ width: "30px", height: "30px", borderRadius: "50%", background: COLORS.bg, color: COLORS.navy }}
              >
                <XLg size={13} />
              </button>
            </div>

            {loadingProfile ? (
              <div className="text-center py-5">
                <div className="spinner-border" role="status" style={{ color: COLORS.navy, width: "2rem", height: "2rem" }}>
                  <span className="visually-hidden">Loading...</span>
                </div>
              </div>
            ) : (
              <div className="p-4">
                <div className="text-center mb-4">
                  {profileImage ? (
                    <img
                      src={profileImage}
                      alt="profile"
                      className="rounded-circle mb-3"
                      style={{ width: "84px", height: "84px", objectFit: "cover", border: `3px solid ${COLORS.primary}` }}
                    />
                  ) : (
                    <PersonCircle size={84} color={COLORS.navy} className="mb-2" />
                  )}
                  <h5 className="fw-bold mb-0" style={{ color: COLORS.navy }}>
                    {adminData?.name || fullName}
                  </h5>
                  <span
                    className="rounded-pill px-3 py-1 fw-bold d-inline-block mt-2"
                    style={{ background: "rgba(255,146,4,0.14)", color: COLORS.primary, fontSize: "11px" }}
                  >
                    Administrator
                  </span>
                </div>

                <div>
                  {[
                    { label: "Email", value: adminData?.email, icon: EnvelopeFill },
                    { label: "Phone", value: adminData?.phone || "—", icon: TelephoneFill },
                    { label: "Role", value: adminData?.role || "admin", icon: ShieldLockFill },
                  ].map((row, i, arr) => (
                    <div
                      key={i}
                      className="d-flex justify-content-between align-items-center py-2"
                      style={{ borderBottom: i < arr.length - 1 ? "1px solid rgba(0,24,69,0.10)" : "none" }}
                    >
                      <span className="d-flex align-items-center gap-2" style={{ fontSize: "12.5px", color: "rgba(0,24,69,0.55)" }}>
                        <row.icon size={12} />
                        {row.label}
                      </span>
                      <span className="fw-bold" style={{ fontSize: "13px", color: COLORS.navy }}>
                        {row.value}
                      </span>
                    </div>
                  ))}
                </div>

                <button
                  className="btn rounded-pill fw-bold border-0 w-100 mt-4 d-flex align-items-center justify-content-center gap-2"
                  style={{ background: COLORS.navy, color: COLORS.white, fontSize: "13px", padding: "10px" }}
                  onClick={() => {
                    setShowProfileModal(false);
                    navigate("/admin-profile");
                  }}
                >
                  <PencilSquare size={13} />
                  Edit profile
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminProfileDropdown;