import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FaEye, FaEyeSlash, FaEnvelope, FaLock } from "react-icons/fa";
import API from "../services/api";

function Login() {
  const navigate = useNavigate();

  // ================= STATES =================
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [focusedField, setFocusedField] = useState("");

  // ================= LOAD SAVED EMAIL =================
  useEffect(() => {
    const savedEmail = localStorage.getItem("rememberEmail");

    if (savedEmail) {
      setEmail(savedEmail);
      setRememberMe(true);
    }
  }, []);

  // ================= LOGIN =================
  const handleLogin = async () => {
    setError("");

    if (!email || !password) {
      setError("Please enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      const res = await API.post("/auth/login", {
        email,
        password,
      });

      console.log("LOGIN RESPONSE:", res.data);

      const { token, role, userId, isFirstLogin } = res.data;

if (!token || !role || !userId) {
  throw new Error("Invalid response from server");
}

localStorage.setItem("email", res.data.email);
localStorage.setItem("token", token);
localStorage.setItem("role", role);
localStorage.setItem("userId", userId);

      localStorage.setItem("token", token);
      localStorage.setItem("role", role);
      localStorage.setItem("userId", userId);
      localStorage.setItem(
        "isFirstLogin",
        String(isFirstLogin)
      );

      if (rememberMe) {
        localStorage.setItem("rememberEmail", email);
      } else {
        localStorage.removeItem("rememberEmail");
      }

      // Teacher first login
      if (
        role === "teacher" &&
        isFirstLogin === true
      ) {
        navigate("/force-change-password");
        return;
      }

      switch (role) {
        case "student":
          navigate("/studentdashboard", {
            replace: true,
          });
          break;

        case "teacher":
          navigate("/teacher-dashboard", {
            replace: true,
          });
          break;

        case "admin":
          navigate("/admindashboard", {
            replace: true,
          });
          break;

        default:
          setError("Unknown user role.");
      }
    } catch (err) {
      console.error(err);

      setError(
        err.response?.data?.message ||
          "Login failed."
      );
    } finally {
      setLoading(false);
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

  const inputWrapStyle = { position: "relative", marginBottom: 16 };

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

  return (
    <div style={{ fontFamily: "'Inter', sans-serif", minHeight: "100vh", background: C.cream }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; }
        .og-login-eye:hover { background: #e7e3da55; }
        .og-login-btn { transition: transform 0.18s ease, box-shadow 0.18s ease, opacity 0.18s ease; }
        .og-login-btn:not(:disabled):hover { transform: translateY(-2px); }
        .og-login-register:hover { opacity: 0.85; }
        @keyframes ogSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .og-login-spinner { animation: ogSpin 0.8s linear infinite; }
      `}</style>

      <div
        className="og-login-grid"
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
              maxWidth: 420,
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
                fontSize: 26,
                color: C.ink,
                textAlign: "center",
                marginBottom: 6,
              }}
            >
              Welcome Back!
            </h3>

            <p
              style={{
                textAlign: "center",
                color: C.slate,
                fontSize: 14,
                marginBottom: 28,
              }}
            >
              Please sign-in to your account and start the adventure
            </p>

            {error && (
              <div
                style={{
                  background: "#fdecea",
                  border: "1px solid #e74c3c33",
                  color: "#e74c3c",
                  borderRadius: 10,
                  padding: "10px 12px",
                  fontSize: 13.5,
                  marginBottom: 18,
                }}
              >
                {error}
              </div>
            )}

            {/* EMAIL */}
            <div>
              <label
                style={{
                  fontWeight: 600,
                  fontSize: 13.5,
                  color: C.ink,
                  marginBottom: 7,
                  display: "block",
                }}
              >
                Email
              </label>

              <div style={inputWrapStyle}>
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
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onFocus={() => setFocusedField("email")}
                  onBlur={() => setFocusedField("")}
                  disabled={loading}
                  style={inputStyle("email")}
                />
              </div>
            </div>

            {/* PASSWORD */}
            <div>
              <label
                style={{
                  fontWeight: 600,
                  fontSize: 13.5,
                  color: C.ink,
                  marginBottom: 7,
                  display: "block",
                }}
              >
                Password
              </label>

              <div style={inputWrapStyle}>
                <FaLock
                  style={{
                    position: "absolute",
                    left: 14,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: focusedField === "password" ? C.orange : C.slateLight,
                    fontSize: 15,
                  }}
                />
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="********"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField("")}
                  disabled={loading}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      handleLogin();
                    }
                  }}
                  style={inputStyle("password", { paddingRight: 44 })}
                />

                <button
                  type="button"
                  className="og-login-eye"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  style={{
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
                  }}
                >
                  {showPassword ? <FaEyeSlash /> : <FaEye />}
                </button>
              </div>
            </div>

            {/* Remember + Forgot */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 24,
              }}
            >
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 14,
                  color: C.slate,
                  cursor: "pointer",
                  userSelect: "none",
                }}
              >
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  style={{ width: 16, height: 16, accentColor: C.orange, cursor: "pointer" }}
                />
                Remember Me
              </label>

              <button
                type="button"
                onClick={() => navigate("/forgot-password")}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  fontSize: 13,
                  color: C.orangeDeep,
                  fontWeight: 600,
                  cursor: "pointer",
                  textDecoration: "none",
                }}
              >
                Forgot Password?
              </button>
            </div>

            {/* LOGIN */}
            <button
              className="og-login-btn"
              disabled={loading}
              onClick={handleLogin}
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
                cursor: loading ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                marginBottom: 14,
                opacity: loading ? 0.75 : 1,
                boxShadow: "0 8px 20px rgba(255,146,4,0.3)",
              }}
            >
              {loading ? (
                <>
                  <span
                    className="og-login-spinner"
                    style={{
                      width: 15,
                      height: 15,
                      borderRadius: "50%",
                      border: "2.5px solid rgba(255,255,255,0.4)",
                      borderTopColor: "#fff",
                      display: "inline-block",
                    }}
                  />
                  Logging in...
                </>
              ) : (
                "Login"
              )}
            </button>

            {/* REGISTER */}
            <button
              className="og-login-register"
              disabled={loading}
              onClick={() => navigate("/register")}
              style={{
                width: "100%",
                background: C.navy,
                color: "#fff",
                border: "none",
                borderRadius: 999,
                padding: "13px 0",
                fontFamily: "'Inter', sans-serif",
                fontWeight: 700,
                fontSize: 15,
                cursor: loading ? "not-allowed" : "pointer",
              }}
            >
              Register
            </button>

            <div style={{ textAlign: "center", marginTop: 22 }}>
              <small style={{ color: C.slateLight, fontSize: 12.5 }}>
                © {new Date().getFullYear()} O'Guru Online Institute
              </small>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;