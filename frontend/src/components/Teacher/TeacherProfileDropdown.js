import React, { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  PersonCircle,
  ChevronDown,
  Person,
  Gear,
  BoxArrowRight,
} from "react-bootstrap-icons";

import profile from "../../assets/profile.png";
import TeacherAccountModal from "./TeacherAccountModal";
import { teacherPhotoUrl } from "../../utils/fileUrls";

function TeacherProfileDropdown({
  fullName = "Teacher",
  profileImage = "",
  // The whole teacher record, when the caller has it. Preferred over the bare
  // filename: a photo on Google Drive has no local file behind its name, so
  // only the record can identify it for the backend resolver. `profileImage`
  // is still accepted for callers that hold nothing else.
  person = null,
}) {
  const avatar = teacherPhotoUrl(person || profileImage);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);

  const dropdownRef = useRef(null);

  const navigate = useNavigate();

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

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("email");
    localStorage.removeItem("name");

    navigate("/login");
  };

  return (
    <>
    <div
      className="position-relative"
      ref={dropdownRef}
    >
      <div
        className="d-flex align-items-center"
        style={{ cursor: "pointer" }}
        onClick={() =>
          setShowDropdown(!showDropdown)
        }
      >
<img
  src={
    avatar || profile
  }
          alt="profile"
          className="rounded-circle"
          width="55"
          height="55"
          style={{
            objectFit: "cover",
          }}
        />

        <div className="ms-3">
          <h6 className="mb-0 fw-bold">
            {fullName}
          </h6>

          <small className="text-muted">
            Teacher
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
              onClick={() => {
                setShowDropdown(false);
                setShowAccountModal(true);
              }}
            >
              <Person className="me-3" />
              My Profile
            </button>

            <button
              className="list-group-item list-group-item-action border-0 py-3"
              onClick={() => navigate("/teacher-settings")}
            >
              <Gear className="me-3" />
              Settings
            </button>

            {/* The button was "w-100 mx-2", i.e. 100% width PLUS 0.5rem of
                margin on each side — 1rem wider than the dropdown, so it
                overflowed the right edge. The padding now lives on this
                wrapper instead, which insets the button evenly on both
                sides and keeps it fully inside the card. */}
            <div className="px-2 py-2">
              <button
                className="btn btn-danger w-100 rounded-3 fw-bold py-2"
                onClick={handleLogout}
              >
                <BoxArrowRight className="me-2" />
                Logout
              </button>
            </div>

          </div>
        </div>
      )}
    </div>

      <TeacherAccountModal
        show={showAccountModal}
        onClose={() => setShowAccountModal(false)}
      />
    </>
  );
}

export default TeacherProfileDropdown;