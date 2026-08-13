import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaEnvelope, FaArrowLeft } from "react-icons/fa";
import axios from "axios";

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const navigate = useNavigate();

  const [focusedField, setFocusedField] = useState("");

  const handleVerify = async () => {
  if (!email) {
    alert("Please enter your email.");
    return;
  }

  try {
    const res = await axios.post(
      "http://localhost:5000/api/auth/send-reset-code",
      { email }
    );

    alert(res.data.message);

    navigate("/verify-code", {
      state: { email },
    });

  } catch (err) {
    alert(
      err.response?.data?.message || "Failed to send verification code."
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

  return (
    <div style={{ fontFamily: "'Inter', sans-serif", minHeight: "100vh", background: C.cream }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; }
        .og-fp-btn { transition: transform 0.18s ease, box-shadow 0.18s ease; }
        .og-fp-btn:hover { transform: translateY(-2px); }
        .og-fp-back:hover { opacity: 0.75; }
      `}</style>

      <div
        className="og-fp-grid"
        style={{
          display: "grid",
          gridTemplateColumns: "1fr",
          minHeight: "100vh",
        }}
      >
        {/* RIGHT */}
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
            <button
              className="og-fp-back"
              onClick={() => navigate("/")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                background: "none",
                border: "none",
                padding: 0,
                marginBottom: 20,
                fontSize: 13,
                fontWeight: 600,
                color: C.slate,
                cursor: "pointer",
              }}
            >
              <FaArrowLeft style={{ fontSize: 12 }} /> Back to login
            </button>

            <h3
              style={{
                fontFamily: "'Fraunces', serif",
                fontWeight: 600,
                fontSize: 24,
                color: C.ink,
                marginBottom: 6,
              }}
            >
              Forgot password?
            </h3>

            <p style={{ color: C.slate, fontSize: 13.5, marginBottom: 26, lineHeight: 1.6 }}>
              No worries. Enter your email and we'll send you a code to reset it.
            </p>

            <label
              style={{
                fontWeight: 600,
                fontSize: 12.5,
                color: C.ink,
                marginBottom: 6,
                display: "block",
              }}
            >
              Email
            </label>

            <div style={{ position: "relative", marginBottom: 22 }}>
              <FaEnvelope
                style={{
                  position: "absolute",
                  left: 14,
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: focusedField === "email" ? C.orange : C.slateLight,
                  fontSize: 15,
                }}
              />
              <input
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onFocus={() => setFocusedField("email")}
                onBlur={() => setFocusedField("")}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleVerify();
                  }
                }}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  border: `1.5px solid ${focusedField === "email" ? C.orange : C.line}`,
                  borderRadius: 10,
                  padding: "12px 14px 12px 42px",
                  fontFamily: "'Inter', sans-serif",
                  fontSize: 14.5,
                  color: C.ink,
                  background: "#ffffff",
                  outline: "none",
                  transition: "border-color 0.2s ease, box-shadow 0.2s ease",
                  boxShadow:
                    focusedField === "email" ? "0 0 0 3px rgba(255,146,4,0.15)" : "none",
                }}
              />
            </div>

            <button
              className="og-fp-btn"
              onClick={handleVerify}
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
              Verify
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ForgotPassword;