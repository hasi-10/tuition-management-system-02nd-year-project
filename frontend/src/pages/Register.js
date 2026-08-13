import { useState } from "react";
import {
  FaEye,
  FaEyeSlash,
  FaUser,
  FaCalendarAlt,
  FaPhone,
  FaEnvelope,
  FaLock,
  FaCheckCircle,
  FaTimesCircle,
} from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import logo from "../assets/image-removebg-preview.png";
import { validatePassword } from "../utils/passwordValidator.js";

function Register() {
  const navigate = useNavigate();

  const [passwordCheck, setPasswordCheck] = useState(null);
  const [showPasswordRules, setShowPasswordRules] = useState(false);
const [showPassword, setShowPassword] = useState(false);
const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [form, setForm] = useState({
    name: "",
    dob: "",
    phone: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [focusedField, setFocusedField] = useState("");

  // Handle input changes
  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // Handle register
  const handleRegister = async () => {

    const validation = validatePassword(form.password);
    if (!validatePassword(form.password).isValid) {
  alert("Password is not strong enough");
  return;
}

if (!validation.isValid) {
  alert("Password does not meet security requirements");
  return;
}
    // 🔐 Basic validation
    if (!form.name || !form.email || !form.password) {
      alert("Please fill all required fields");
      return;
    }

    if (form.password !== form.confirmPassword) {
      alert("Passwords do not match");
      return;
    }

    try {
      const res = await API.post("/auth/register", form);

      console.log("Register response:", res);

      // ✅ Only redirect if success
      if (res.status === 200 || res.status === 201) {
        alert("Registered successfully! Please login.");

        // Redirect to login page
        navigate("/", { replace: true });
      }

    } catch (err) {
      console.error("Register error:", err);

      alert(
        err.response?.data?.message ||
        "Registration failed. Check backend."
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
    success: "#2fae63",
    danger: "#e74c3c",
    amber: "#f0a202",
  };

  const strengthCount = passwordCheck
    ? Object.values(passwordCheck.rules).filter(Boolean).length
    : 0;

  const strengthColor =
    strengthCount === 0
      ? "transparent"
      : strengthCount < 3
      ? C.danger
      : strengthCount < 5
      ? C.amber
      : C.success;

  const inputWrapStyle = { position: "relative" };

  const inputStyle = (field, extra = {}) => ({
    width: "100%",
    boxSizing: "border-box",
    border: `1.5px solid ${focusedField === field ? C.orange : C.line}`,
    borderRadius: 10,
    padding: "11px 14px 11px 40px",
    fontFamily: "'Inter', sans-serif",
    fontSize: 14,
    color: C.ink,
    background: "#ffffff",
    outline: "none",
    transition: "border-color 0.2s ease, box-shadow 0.2s ease",
    boxShadow: focusedField === field ? "0 0 0 3px rgba(255,146,4,0.15)" : "none",
    ...extra,
  });

  const iconStyle = (field) => ({
    position: "absolute",
    left: 13,
    top: "50%",
    transform: "translateY(-50%)",
    color: focusedField === field ? C.orange : C.slateLight,
    fontSize: 14,
  });

  const RuleRow = ({ ok, label }) => (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "3px 0" }}>
      {ok ? (
        <FaCheckCircle style={{ color: C.success, fontSize: 13, flexShrink: 0 }} />
      ) : (
        <FaTimesCircle style={{ color: C.danger, fontSize: 13, flexShrink: 0 }} />
      )}
      <span style={{ fontSize: 12.5, color: ok ? C.success : C.danger }}>{label}</span>
    </div>
  );

  return (
    <div style={{ fontFamily: "'Inter', sans-serif", minHeight: "100vh", background: C.cream }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700;800&display=swap');
        * { box-sizing: border-box; }
        .og-reg-btn { transition: transform 0.18s ease, box-shadow 0.18s ease, opacity 0.18s ease; }
        .og-reg-btn:not(:disabled):hover { transform: translateY(-2px); }
        .og-reg-eye:hover { background: #e7e3da55; }
        .og-reg-tab { transition: background 0.15s ease, color 0.15s ease; }
        @media (max-width: 640px) {
          .og-reg-cols { grid-template-columns: 1fr !important; }
        }
      `}</style>

      <div
        className="og-reg-grid"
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
              maxWidth: 560,
              background: "#ffffff",
              borderRadius: 20,
              padding: "36px 40px",
              boxShadow: "0 20px 50px rgba(10,22,40,0.08)",
              border: `1px solid ${C.line}`,
            }}
          >
            {/* TOP TOGGLE */}
            <div
              style={{
                display: "flex",
                background: C.cream,
                borderRadius: 999,
                padding: 4,
                marginBottom: 26,
                maxWidth: 260,
                marginLeft: "auto",
                marginRight: "auto",
              }}
            >
              <button
                className="og-reg-tab"
                onClick={() => navigate("/")}
                style={{
                  flex: 1,
                  border: "none",
                  borderRadius: 999,
                  padding: "9px 0",
                  background: "transparent",
                  color: C.slate,
                  fontWeight: 700,
                  fontSize: 13.5,
                  cursor: "pointer",
                }}
              >
                Login
              </button>

              <button
                className="og-reg-tab"
                style={{
                  flex: 1,
                  border: "none",
                  borderRadius: 999,
                  padding: "9px 0",
                  background: `linear-gradient(135deg, ${C.orange}, ${C.orangeDeep})`,
                  color: "#fff",
                  fontWeight: 700,
                  fontSize: 13.5,
                  cursor: "default",
                }}
              >
                Register
              </button>
            </div>

            <h3
              style={{
                fontFamily: "'Fraunces', serif",
                fontWeight: 600,
                fontSize: 24,
                color: C.ink,
                textAlign: "center",
                marginBottom: 4,
              }}
            >
              Create your account
            </h3>
            <p style={{ textAlign: "center", color: C.slate, fontSize: 13.5, marginBottom: 26 }}>
              Join O'Guru and start learning today.
            </p>

            {/* FORM */}
            <div className="og-reg-cols" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <div>
                <label style={{ fontWeight: 600, fontSize: 12.5, color: C.ink, marginBottom: 6, display: "block" }}>
                  Full Name
                </label>
                <div style={inputWrapStyle}>
                  <FaUser style={iconStyle("name")} />
                  <input
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    onFocus={() => setFocusedField("name")}
                    onBlur={() => setFocusedField("")}
                    placeholder="Full Name"
                    style={inputStyle("name")}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontWeight: 600, fontSize: 12.5, color: C.ink, marginBottom: 6, display: "block" }}>
                  Date of Birth
                </label>
                <div style={inputWrapStyle}>
                  <FaCalendarAlt style={iconStyle("dob")} />
                  <input
                    type="date"
                    name="dob"
                    value={form.dob}
                    onChange={handleChange}
                    onFocus={() => setFocusedField("dob")}
                    onBlur={() => setFocusedField("")}
                    style={inputStyle("dob")}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontWeight: 600, fontSize: 12.5, color: C.ink, marginBottom: 6, display: "block" }}>
                  Phone Number
                </label>
                <div style={inputWrapStyle}>
                  <FaPhone style={iconStyle("phone")} />
                  <input
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    onFocus={() => setFocusedField("phone")}
                    onBlur={() => setFocusedField("")}
                    placeholder="Phone Number"
                    style={inputStyle("phone")}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontWeight: 600, fontSize: 12.5, color: C.ink, marginBottom: 6, display: "block" }}>
                  Email
                </label>
                <div style={inputWrapStyle}>
                  <FaEnvelope style={iconStyle("email")} />
                  <input
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    onFocus={() => setFocusedField("email")}
                    onBlur={() => setFocusedField("")}
                    placeholder="Email"
                    style={inputStyle("email")}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontWeight: 600, fontSize: 12.5, color: C.ink, marginBottom: 6, display: "block" }}>
                  Password
                </label>
                <div style={inputWrapStyle}>
                  <FaLock style={iconStyle("password")} />
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={form.password}
                    onFocus={() => {
                      setShowPasswordRules(true);
                      setFocusedField("password");
                    }}
                    onBlur={() => {
                      setShowPasswordRules(false);
                      setFocusedField("");
                    }}
                    onChange={(e) => {
                      const value = e.target.value;
                      setForm({ ...form, password: value });
                      setPasswordCheck(validatePassword(value));
                    }}
                    placeholder="Password"
                    style={inputStyle("password", { paddingRight: 40 })}
                  />
                  <button
                    className="og-reg-eye"
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    style={{
                      position: "absolute",
                      right: 5,
                      top: "50%",
                      transform: "translateY(-50%)",
                      width: 30,
                      height: 30,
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

              <div>
                <label style={{ fontWeight: 600, fontSize: 12.5, color: C.ink, marginBottom: 6, display: "block" }}>
                  Confirm Password
                </label>
                <div style={inputWrapStyle}>
                  <FaLock style={iconStyle("confirmPassword")} />
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    name="confirmPassword"
                    value={form.confirmPassword}
                    onFocus={() => {
                      setShowPasswordRules(true);
                      setFocusedField("confirmPassword");
                    }}
                    onBlur={() => {
                      setShowPasswordRules(false);
                      setFocusedField("");
                    }}
                    onChange={handleChange}
                    placeholder="Confirm Password"
                    style={inputStyle("confirmPassword", { paddingRight: 40 })}
                  />
                  <button
                    className="og-reg-eye"
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                    style={{
                      position: "absolute",
                      right: 5,
                      top: "50%",
                      transform: "translateY(-50%)",
                      width: 30,
                      height: 30,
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
                    {showConfirmPassword ? <FaEyeSlash /> : <FaEye />}
                  </button>
                </div>
              </div>
            </div>

            {/* PASSWORD RULES PANEL */}
            {showPasswordRules && passwordCheck && (
              <div
                style={{
                  marginTop: 16,
                  padding: 14,
                  borderRadius: 12,
                  background: C.cream,
                  border: `1px solid ${C.line}`,
                }}
              >
                <div className="og-reg-cols" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 12 }}>
                  <RuleRow ok={passwordCheck.rules.length} label="8-20 characters" />
                  <RuleRow ok={passwordCheck.rules.upper} label="At least 1 uppercase letter" />
                  <RuleRow ok={passwordCheck.rules.lower} label="At least 1 lowercase letter" />
                  <RuleRow ok={passwordCheck.rules.number} label="At least 1 number" />
                  <RuleRow ok={passwordCheck.rules.symbol} label="At least 1 symbol" />
                </div>

                <div style={{ marginTop: 12, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: C.ink }}>Password strength</span>
                  <span
                    style={{
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: passwordCheck?.isValid ? C.success : C.danger,
                    }}
                  >
                    {passwordCheck?.isValid ? "Strong" : "Weak"}
                  </span>
                </div>

                <div
                  style={{
                    marginTop: 8,
                    height: 6,
                    width: "100%",
                    borderRadius: 999,
                    background: C.line,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      height: "100%",
                      width: strengthCount * 20 + "%",
                      background: strengthColor,
                      transition: "width 0.2s ease, background 0.2s ease",
                    }}
                  />
                </div>

                {form.confirmPassword.length > 0 && (
                  <p
                    style={{
                      marginTop: 10,
                      marginBottom: 0,
                      fontSize: 12.5,
                      fontWeight: 600,
                      color: form.password === form.confirmPassword ? C.success : C.danger,
                    }}
                  >
                    {form.password === form.confirmPassword
                      ? "Passwords match"
                      : "Passwords do not match"}
                  </p>
                )}
              </div>
            )}

            {/* BUTTONS */}
            <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
              <button
                className="og-reg-btn"
                onClick={handleRegister}
                disabled={!passwordCheck?.isValid}
                style={{
                  flex: 1,
                  background: !passwordCheck?.isValid
                    ? C.slateLight
                    : `linear-gradient(135deg, ${C.orange}, ${C.orangeDeep})`,
                  color: "#fff",
                  border: "none",
                  borderRadius: 999,
                  padding: "13px 0",
                  fontFamily: "'Inter', sans-serif",
                  fontWeight: 700,
                  fontSize: 15,
                  cursor: !passwordCheck?.isValid ? "not-allowed" : "pointer",
                  boxShadow: !passwordCheck?.isValid ? "none" : "0 8px 20px rgba(255,146,4,0.3)",
                }}
              >
                Register
              </button>

              <button
                onClick={() => navigate("/")}
                style={{
                  flex: 1,
                  background: "transparent",
                  color: C.navy,
                  border: `1.5px solid ${C.navy}`,
                  borderRadius: 999,
                  padding: "13px 0",
                  fontFamily: "'Inter', sans-serif",
                  fontWeight: 700,
                  fontSize: 15,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Register;