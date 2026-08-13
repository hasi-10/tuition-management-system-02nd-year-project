import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import { FaLock, FaEye, FaEyeSlash } from "react-icons/fa";

function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const navigate = useNavigate(); // ✅ ADD THIS
const { state } = useLocation();
const email = state?.email;

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [focusedField, setFocusedField] = useState("");


const handleUpdate = async () => {

  if (!password || !confirm) {
    alert("Please fill all fields.");
    return;
  }

  if (password !== confirm) {
    alert("Passwords do not match.");
    return;
  }

  try {

    const res = await axios.post(
      "http://localhost:5000/api/auth/reset-password",
      {
        email,
        password,
      }
    );

    alert(res.data.message);

    navigate("/");

  } catch (err) {

    console.log(err);

    alert(
      err.response?.data?.message ||
      "Password reset failed."
    );

  }

};

  // ================= UI TOKENS =================
  const C = {
    navy: "#001845",
    navyDeep: "#000d29",
    orange: "#FF9204",
    orangeDeep: "#d97600",
    ink: "#141a2b",
    slate: "#5b6478",
    slateLight: "#8b94a8",
    line: "#e7e3da",
    cream: "#FFFAFA",
  };

  const inputStyle = (field, extra = {}) => ({
    width: "100%",
    boxSizing: "border-box",
    border: `1.5px solid ${focusedField === field ? C.orange : C.line}`,
    borderRadius: 10,
    padding: "12px 14px 12px 42px",
    fontFamily: "'Inter', sans-serif",
    fontSize: 14.5,
    color: C.ink,
    background: "#ffffff",
    outline: "none",
    transition: "border-color 0.2s ease, box-shadow 0.2s ease",
    boxShadow: focusedField === field ? "0 0 0 3px rgba(255,146,4,0.15)" : "none",
    ...extra,
  });

  const iconStyle = (field) => ({
    position: "absolute",
    left: 14,
    top: "50%",
    transform: "translateY(-50%)",
    color: focusedField === field ? C.orange : C.slateLight,
    fontSize: 15,
  });

  const eyeBtnStyle = {
    position: "absolute",
    right: 6,
    top: "50%",
    transform: "translateY(-50%)",
    width: 32,
    height: 32,
    borderRadius: 8,
    border: "none",
    background: "transparent",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    color: C.slate,
  };

  return (
    <div style={{ fontFamily: "'Inter', sans-serif", minHeight: "100vh", background: C.cream }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; }
        .og-rp-eye:hover { background: #e7e3da55; }
        .og-rp-btn { transition: transform 0.18s ease, box-shadow 0.18s ease; }
        .og-rp-btn:hover { transform: translateY(-2px); }
      `}</style>

      <div
        className="og-rp-grid"
        style={{
          display: "grid",
          gridTemplateColumns: "1fr",
          minHeight: "100vh",
        }}
      >
        {/* RIGHT SIDE */}
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "40px 24px",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 400,
              background: "#ffffff",
              borderRadius: 20,
              padding: "40px 36px",
              boxShadow: "0 20px 50px rgba(10,22,40,0.08)",
              border: `1px solid ${C.line}`,
            }}
          >
            <h3
              style={{
                fontFamily: "'Fraunces', serif",
                fontWeight: 600,
                fontSize: 24,
                color: C.ink,
                marginBottom: 6,
              }}
            >
              Set new password
            </h3>

            <p style={{ color: C.slate, fontSize: 13.5, marginBottom: 26, lineHeight: 1.6 }}>
              Choose a strong password you haven't used before.
            </p>

            <label style={{ fontWeight: 600, fontSize: 12.5, color: C.ink, marginBottom: 6, display: "block" }}>
              New password
            </label>
            <div style={{ position: "relative", marginBottom: 16 }}>
              <FaLock style={iconStyle("password")} />
              <input
                type={showPassword ? "text" : "password"}
                placeholder="New password"
                onChange={(e) => setPassword(e.target.value)}
                onFocus={() => setFocusedField("password")}
                onBlur={() => setFocusedField("")}
                style={inputStyle("password", { paddingRight: 44 })}
              />
              <button
                type="button"
                className="og-rp-eye"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                style={eyeBtnStyle}
              >
                {showPassword ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>

            <label style={{ fontWeight: 600, fontSize: 12.5, color: C.ink, marginBottom: 6, display: "block" }}>
              Confirm password
            </label>
            <div style={{ position: "relative", marginBottom: 24 }}>
              <FaLock style={iconStyle("confirm")} />
              <input
                type={showConfirm ? "text" : "password"}
                placeholder="Confirm password"
                onChange={(e) => setConfirm(e.target.value)}
                onFocus={() => setFocusedField("confirm")}
                onBlur={() => setFocusedField("")}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleUpdate();
                  }
                }}
                style={inputStyle("confirm", { paddingRight: 44 })}
              />
              <button
                type="button"
                className="og-rp-eye"
                onClick={() => setShowConfirm(!showConfirm)}
                aria-label={showConfirm ? "Hide password" : "Show password"}
                style={eyeBtnStyle}
              >
                {showConfirm ? <FaEyeSlash /> : <FaEye />}
              </button>
            </div>

            <button
              className="og-rp-btn"
              onClick={handleUpdate}
              style={{
                width: "100%",
                background: `linear-gradient(135deg, ${C.orange}, ${C.orangeDeep})`,
                color: "#fff",
                border: "none",
                borderRadius: 999,
                padding: "13px 0",
                fontFamily: "'Inter', sans-serif",
                fontWeight: 700,
                fontSize: 15,
                cursor: "pointer",
                boxShadow: "0 8px 20px rgba(255,146,4,0.3)",
              }}
            >
              Update password
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ResetPassword;