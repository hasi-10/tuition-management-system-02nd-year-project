import { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";
import { FaArrowLeft, FaClock } from "react-icons/fa";

function VerifyCode() {
  const navigate = useNavigate();
  const { state } = useLocation();

  const email = state?.email;

  const [otp, setOtp] = useState(["", "", "", ""]);
  const [timeLeft, setTimeLeft] = useState(120);

  const inputRefs = useRef([]);

  // Countdown Timer
  useEffect(() => {
    if (timeLeft <= 0) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft]);

  // Handle OTP typing
  const handleChange = (index, value) => {
    if (!/^\d?$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    if (value && index < 3) {
      inputRefs.current[index + 1].focus();
    }
  };

  // Handle Backspace
  const handleKeyDown = (index, e) => {
    if (
      e.key === "Backspace" &&
      otp[index] === "" &&
      index > 0
    ) {
      inputRefs.current[index - 1].focus();
    }
  };

  // Verify OTP
  const handleVerify = async () => {
    const code = otp.join("");

    if (code.length !== 4) {
      alert("Please enter the 4-digit code.");
      return;
    }

    try {
      const res = await axios.post(
        "http://localhost:5000/api/auth/verify-reset-code",
        {
          email,
          code,
        }
      );

      alert(res.data.message);

      navigate("/reset-password", {
        state: { email },
      });

    } catch (err) {
      alert(
        err.response?.data?.message ||
        "Verification failed."
      );
    }
  };

  // Resend OTP
  const handleResend = async () => {
    try {
      await axios.post(
        "http://localhost:5000/api/auth/send-reset-code",
        {
          email,
        }
      );

      setTimeLeft(120);
      setOtp(["", "", "", ""]);

      alert("New OTP sent successfully!");

    } catch (err) {
      alert("Unable to resend OTP.");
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
    danger: "#e74c3c",
  };

  const isComplete = otp.join("").length === 4;

  return (
    <div style={{ fontFamily: "'Inter', sans-serif", minHeight: "100vh", background: C.cream }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; }
        .og-otp-input { transition: border-color 0.2s ease, box-shadow 0.2s ease; }
        .og-otp-input:focus { border-color: #FF9204 !important; box-shadow: 0 0 0 3px rgba(255,146,4,0.15); outline: none; }
        .og-vc-btn { transition: transform 0.18s ease, box-shadow 0.18s ease, opacity 0.18s ease; }
        .og-vc-btn:not(:disabled):hover { transform: translateY(-2px); }
        .og-vc-resend:not(:disabled):hover { opacity: 0.75; }
        .og-vc-back:hover { opacity: 0.75; }
      `}</style>

      <div
        className="og-vc-grid"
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
              textAlign: "center",
            }}
          >
            <button
              className="og-vc-back"
              onClick={() => navigate("/forgot-password")}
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
              <FaArrowLeft style={{ fontSize: 12 }} /> Back
            </button>

            <h3
              style={{
                fontFamily: "'Fraunces', serif",
                fontWeight: 600,
                fontSize: 24,
                color: C.ink,
                marginBottom: 6,
                textAlign: "center",
              }}
            >
              Verify code
            </h3>

            <p style={{ color: C.slate, fontSize: 13.5, marginBottom: 26, lineHeight: 1.6 }}>
              Enter the 4-digit code sent to {email ? <strong style={{ color: C.ink }}>{email}</strong> : "your email"}.
            </p>

            <div style={{ display: "flex", justifyContent: "center", gap: 12, marginBottom: 22 }}>
              {otp.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => (inputRefs.current[index] = el)}
                  className="og-otp-input"
                  style={{
                    width: 54,
                    height: 60,
                    fontSize: 22,
                    fontWeight: 700,
                    textAlign: "center",
                    borderRadius: 12,
                    border: `1.5px solid ${C.line}`,
                    color: C.ink,
                    fontFamily: "'Inter', sans-serif",
                  }}
                  maxLength="1"
                  value={digit}
                  onChange={(e) =>
                    handleChange(index, e.target.value)
                  }
                  onKeyDown={(e) =>
                    handleKeyDown(index, e)
                  }
                />
              ))}
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                marginBottom: 24,
                color: timeLeft > 0 ? C.slate : C.danger,
                fontWeight: 600,
                fontSize: 13.5,
              }}
            >
              <FaClock style={{ fontSize: 13 }} />
              Time remaining: {Math.floor(timeLeft / 60)}:
              {(timeLeft % 60).toString().padStart(2, "0")}
            </div>

            <button
              className="og-vc-btn"
              disabled={!isComplete}
              onClick={handleVerify}
              style={{
                width: "100%",
                background: !isComplete
                  ? C.slateLight
                  : `linear-gradient(135deg, ${C.orange}, ${C.orangeDeep})`,
                color: "#fff",
                border: "none",
                borderRadius: 999,
                padding: "13px 0",
                fontFamily: "'Inter', sans-serif",
                fontWeight: 700,
                fontSize: 15,
                cursor: !isComplete ? "not-allowed" : "pointer",
                boxShadow: !isComplete ? "none" : "0 8px 20px rgba(255,146,4,0.3)",
                marginBottom: 14,
              }}
            >
              Verify code
            </button>

            <button
              className="og-vc-resend"
              disabled={timeLeft > 0}
              onClick={handleResend}
              style={{
                background: "none",
                border: "none",
                fontSize: 13.5,
                fontWeight: 600,
                color: timeLeft > 0 ? C.slateLight : C.orangeDeep,
                cursor: timeLeft > 0 ? "not-allowed" : "pointer",
              }}
            >
              Resend code
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default VerifyCode;