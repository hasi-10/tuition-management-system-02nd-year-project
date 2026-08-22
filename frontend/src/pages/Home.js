import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Menu, X, Phone, Mail, Send, ChevronLeft, ChevronRight,
  GraduationCap, Trophy, BookOpen, Atom, FlaskConical, Sigma, Dna,
  MapPin, Globe, MessageCircle, ArrowRight, CheckCircle2, User,
  Video, PlaySquare, ClipboardCheck
} from "lucide-react";
import { FaBook, FaGraduationCap, FaLaptop, FaSyncAlt } from "react-icons/fa";
import API from "../services/api"; // Add this import for backend integration
import logo from "../assets/image-removebg-preview.png";

/* ============================================================
   TOKENS — O'Guru Online Institute
   Palette:  navy #0a1628 (authority/night-study), navyDeep #0d2145,
             gold #efb04d (the brand accent, kept from the original),
             cyan #5fd4d6 (a cool counterpoint for the science subjects),
             cream #f7f5f0 (warm paper background for light sections)
   Type:     Fraunces (display, characterful serif for headlines),
             Inter (body/UI), IBM Plex Mono (labels, stats, eyebrows —
             a "lab notebook" utility voice that fits Physics/Chem/Maths/Bio)
   Signature: an orbiting "subject ring" in the hero — four subject glyphs
             circling a graduation cap, standing in for the four subjects
             this institute teaches, instead of a generic stat block.
   ============================================================ */

const C = {
  navy: "#0a1628",
  navyDeep: "#071021",
  navyMid: "#122a52",
  gold: "#FF9204",
  goldDeep: "#CC7503",
  cyan: "#5fd4d6",
  cream: "#f8f6f1",
  paper: "#ffffff",
  ink: "#141a2b",
  slate: "#5b6478",
  slateLight: "#8b94a8",
  line: "#e7e3da",
};

const FONTS = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600;9..144,700&family=Inter:wght@400;500;600;700;800&family=IBM+Plex+Mono:wght@500;600&display=swap');
`;

const SUBJECTS = [
  { name: "O/L Classes", Icon:FaBook , color: "#5fd4d6" },
  { name: "A/L Classes", Icon: FaGraduationCap , color: "#FF9204" },
  { name: "Online Classes", Icon: FaLaptop , color: "#8ea9f0" },
  { name: "Revision Classes", Icon: FaSyncAlt , color: "#7fd88a" },
];

const WORK_STEPS = [
  { icon: BookOpen, title: "Browse subjects", text: "Discover quality learning across multiple subjects, guided by lecturers who are experts in their fields." },
  { icon: CheckCircle2, title: "Choose & enrol", text: "Pick your subject and class, and enrol in a few simple steps — no paperwork, no waiting." },
  { icon: GraduationCap, title: "Learn & track", text: "Join live online lessons, study at your own pace, and keep an eye on your progress as you go." },
  { icon: Trophy, title: "Achieve", text: "Finish your course, sit with confidence, and open doors with results that speak for themselves." },
];

/* ---------------- Small building blocks ---------------- */

function Pill({ children, style, ...rest }) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        fontFamily: "'IBM Plex Mono', monospace",
        fontSize: 11,
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        padding: "6px 12px",
        borderRadius: 999,
        ...style,
      }}
      {...rest}
    >
      {children}
    </span>
  );
}

function SectionEyebrow({ children, dark }) {
  return (
    <div
      style={{
        fontFamily: "'IBM Plex Mono', monospace",
        fontSize: 12,
        letterSpacing: "0.14em",
        textTransform: "uppercase",
        color: dark ? C.gold : C.goldDeep,
        marginBottom: 10,
        display: "flex",
        alignItems: "center",
        gap: 10,
      }}
    >
      <span style={{ width: 24, height: 2, background: dark ? C.gold : C.goldDeep, display: "inline-block" }} />
      {children}
    </div>
  );
}

/* ---------------- Orbit signature (hero) ---------------- */

function SubjectOrbit() {
  return (
    <div style={{ position: "relative", width: 340, height: 340, maxWidth: "100%" }}>
      <style>{`
        @keyframes orbitSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes orbitSpinReverse { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
        @keyframes corePulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(255,146,4,0.35); }
          50% { box-shadow: 0 0 0 18px rgba(255,146,4,0); }
        }
        .orbit-ring { animation: orbitSpin 22s linear infinite; }
        .orbit-icon { animation: orbitSpinReverse 22s linear infinite; }
        @media (prefers-reduced-motion: reduce) {
          .orbit-ring, .orbit-icon { animation: none; }
        }
      `}</style>

      {/* outer dashed ring */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          border: `1.5px dashed rgba(255,146,4,0.35)`,
        }}
      />

      {/* rotating ring carrying subject nodes */}
      <div className="orbit-ring" style={{ position: "absolute", inset: 0 }}>
        {SUBJECTS.map((s, i) => {
          const angle = (360 / SUBJECTS.length) * i;
          const rad = (angle * Math.PI) / 180;
          const r = 160;
          const x = 170 + r * Math.cos(rad) - 30;
          const y = 170 + r * Math.sin(rad) - 30;
          return (
            <div
              key={s.name}
              className="orbit-icon"
              style={{
                position: "absolute",
                left: x,
                top: y,
                width: 60,
                height: 60,
                borderRadius: "50%",
                background: C.navyMid,
                border: `1.5px solid ${s.color}55`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
              title={s.name}
            >
              <s.Icon size={26} color={s.color} strokeWidth={1.75} />
            </div>
          );
        })}
      </div>

      {/* static core */}
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: "translate(-50%,-50%)",
          width: 148,
          height: 148,
          borderRadius: "50%",
          background: `radial-gradient(circle at 35% 30%, ${C.navyMid}, ${C.navyDeep})`,
          border: `2px solid ${C.gold}`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          animation: "corePulse 3s ease-in-out infinite",
        }}
      >
        <GraduationCap size={40} color={C.gold} strokeWidth={1.6} />
        <span
          style={{
            fontFamily: "'IBM Plex Mono', monospace",
            fontSize: 10,
            letterSpacing: "0.1em",
            color: "#cfd9ee",
            marginTop: 6,
            textTransform: "uppercase",
          }}
        >
          O'Guru
        </span>
      </div>
    </div>
  );
}

/* ---------------- Navbar ---------------- */

function NavBar({
  scrolled,
  scrollToSection,
  homeRef,
  contactRef,
  lecturerRef,
}) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const NavBtn = ({ label, sectionRef }) => (
    <button
      onClick={() => {
        scrollToSection(sectionRef);
        setOpen(false);
      }}
      style={{
        background: "transparent",
        border: "none",
        cursor: "pointer",
        fontFamily: "'Inter', sans-serif",
        fontSize: 15,
        fontWeight: 600,
        padding: "8px 4px",
        color: "#ffffff",
      }}
    >
      {label}
    </button>
  );

  return (


    <nav
      style={{
  background: "transparent",
  position: "absolute",
  top: 0,
  left: 0,
  right: 0,
  zIndex: 100,
  borderBottom: "none",
  boxShadow: "none",
}}
    >


      
      <div
        style={{
          maxWidth: 1200,
          margin: "0 auto",
          padding: "14px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        {/* Logo mark */}
        <button
          onClick={() => scrollToSection(homeRef)}
          style={{ display: "flex", alignItems: "center", gap: 10, background: "none", border: "none", cursor: "pointer" }}
        >
          <img
            src={logo}
            alt="O'Guru Logo"
            style={{
              // Slightly larger than the previous 95px. objectFit "contain"
              // keeps the aspect ratio, and maxWidth stops it overflowing
              // the navbar on narrow screens.
              width: 118,
              height: 118,
              maxWidth: "100%",
              objectFit: "contain",
            }}
          />
          <span style={{ fontFamily: "'Fraunces', serif", fontSize: 19, fontWeight: 600, color: "#ffffff" }}>
            O'Guru <span style={{ color: C.gold }}>Online</span>
          </span>
        </button>

        {/* Desktop nav */}
        <div className="og-desktop-nav" style={{ display: "flex", alignItems: "center", gap: 32 }}>
          <NavBtn label="Home" sectionRef={homeRef} />
          <NavBtn label="Contact Us" sectionRef={contactRef} />
          <NavBtn label="Our Lecturers" sectionRef={lecturerRef} />
        </div>

        {/* Auth buttons */}
        <div className="og-desktop-nav" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            onClick={() => navigate("/login")}
            style={{
              background: "transparent",
              border: `1.5px solid #ffffff`,
              color: "#ffffff",
              borderRadius: 999,
              padding: "9px 22px",
              fontFamily: "'Inter', sans-serif",
              fontWeight: 600,
              fontSize: 14,
              cursor: "pointer",
              transition: "all 0.2s ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "#ffffff";
              e.currentTarget.style.color = C.navy;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "transparent";
              e.currentTarget.style.color = "#ffffff";
            }}
          >
            Login
          </button>
          <button
            onClick={() => navigate("/register")}
            style={{
              background: `linear-gradient(135deg, ${C.gold}, ${C.goldDeep})`,
              border: "none",
              color: C.navy,
              borderRadius: 999,
              padding: "9px 22px",
              fontFamily: "'Inter', sans-serif",
              fontWeight: 700,
              fontSize: 14,
              cursor: "pointer",
              boxShadow: "0 6px 16px rgba(255,146,4,0.35)",
              transition: "transform 0.2s ease",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.transform = "translateY(-1px) scale(1.03)")}
            onMouseLeave={(e) => (e.currentTarget.style.transform = "translateY(0) scale(1)")}
          >
            Register
          </button>
        </div>

        {/* Mobile toggle */}
        <button
          className="og-mobile-toggle"
          onClick={() => setOpen(!open)}
          style={{ display: "none", background: "none", border: "none", cursor: "pointer" }}
        >
          {open ? <X size={26} color="#ffffff" /> : <Menu size={26} color="#ffffff" />}
        </button>
      </div>

      {/* Mobile menu */}
      {open && (
        <div
          className="og-mobile-panel"
          style={{
            borderTop: `1px solid ${C.line}`,
            padding: "16px 24px 22px",
            display: "flex",
            flexDirection: "column",
            gap: 14,
            background: C.navy,
          }}
        >
          <NavBtn label="Home" sectionRef={homeRef} />
          <NavBtn label="Contact Us" sectionRef={contactRef} />
          <NavBtn label="Our Lecturers" sectionRef={lecturerRef} />
          <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
            <button
              style={{
                flex: 1, background: "transparent", border: `1.5px solid #ffffff`, color: "#ffffff",
                borderRadius: 999, padding: "10px 0", fontWeight: 600, fontFamily: "'Inter', sans-serif", cursor: "pointer",
              }}
            >
              Login
            </button>
            <button
              onClick={() => {
                setOpen(false);
                navigate("/register");
              }}
              style={{
                flex: 1, background: C.gold, border: "none", color: C.navy,
                borderRadius: 999, padding: "10px 0", fontWeight: 700, fontFamily: "'Inter', sans-serif", cursor: "pointer",
              }}
            >
              Register
            </button>
          </div>
        </div>
      )}

      <style>{`
        @media (max-width: 860px) {
          .og-desktop-nav { display: none !important; }
          .og-mobile-toggle { display: block !important; }
        }
      `}</style>
    </nav>
  );
}

/* ---------------- Home tab content ---------------- */

function HomeSection({
  scrolled,
  scrollToSection,
  homeRef,
  contactRef,
  lecturerRef,
}) {
  const navigate = useNavigate();
  const rotatingWords = SUBJECTS.map((s) => s.name);
  const [wordIndex, setWordIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setWordIndex((p) => (p + 1) % rotatingWords.length), 2200);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="og-fade-in">
      <style>{`
        @keyframes ogFadeUp { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: translateY(0); } }
        .og-fade-1 { animation: ogFadeUp 0.6s ease-out both; }
        .og-fade-2 { animation: ogFadeUp 0.6s ease-out 0.15s both; }
        .og-fade-3 { animation: ogFadeUp 0.6s ease-out 0.3s both; }
        @keyframes ogWordSwap {
          0% { opacity: 0; transform: translateY(10px); }
          15% { opacity: 1; transform: translateY(0); }
          85% { opacity: 1; transform: translateY(0); }
          100% { opacity: 0; transform: translateY(-10px); }
        }
        .og-rotating-word { display: inline-block; color: ${C.gold}; animation: ogWordSwap 2.2s ease-in-out infinite; }
        .og-register-btn { transition: transform 0.2s ease, box-shadow 0.2s ease; }
        .og-register-btn:hover { transform: translateY(-2px) scale(1.03); box-shadow: 0 10px 26px rgba(255,146,4,0.45); }
        .og-step-card { transition: transform 0.25s ease, box-shadow 0.25s ease; }
        .og-step-card:hover { transform: translateY(-6px); box-shadow: 0 16px 34px rgba(10,22,40,0.10); }
      `}</style>




<NavBar
  scrolled={scrolled}
  scrollToSection={scrollToSection}
  homeRef={homeRef}
  lecturerRef={lecturerRef}
  contactRef={contactRef}
/>







      {/* HERO */}
      <div
        style={{
         background: `radial-gradient(1100px 500px at 85% -10%, ${C.navyMid} 0%, transparent 60%), linear-gradient(180deg, ${C.navy}, ${C.navyDeep})`,
marginTop: 0,
          padding: "140px 24px 56px",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1.1fr 0.9fr",
              gap: 40,
              alignItems: "center",
            }}
            className="og-hero-grid"
          >
            <div className="og-fade-1">
              <Pill style={{ background: "rgba(255,146,4,0.12)", color: C.gold, marginBottom: 18 }}>
                Live online classes · Sri Lanka
              </Pill>
              <h1
                style={{
                  fontFamily: "'Fraunces', serif",
                  fontWeight: 600,
                  fontSize: "clamp(34px, 4.6vw, 54px)",
                  lineHeight: 1.12,
                  color: "#fff",
                  marginBottom: 18,
                }}
              >
                Master{" "}
                <span key={wordIndex} className="og-rotating-word">
                  {rotatingWords[wordIndex]}
                </span>
                <br />
                with Sri Lanka's top lecturers
              </h1>
              <p style={{ color: "#a9b7d1", fontSize: 16.5, lineHeight: 1.7, marginBottom: 30, maxWidth: 480, fontFamily: "'Inter', sans-serif" }}>
                O’Guru brings quality education together in one place — taught live by experienced lecturers who are dedicated to helping students achieve their best results.
              </p>
              <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                <button
                  className="og-register-btn"
                  onClick={() => navigate("/register")}
                  style={{
                    background: `linear-gradient(135deg, ${C.gold}, ${C.goldDeep})`,
                    color: C.navy,
                    border: "none",
                    borderRadius: 999,
                    padding: "14px 30px",
                    fontFamily: "'Inter', sans-serif",
                    fontWeight: 700,
                    fontSize: 15,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  Register now <ArrowRight size={17} />
                </button>
                <button
                  onClick={() =>
                    document
                      .getElementById("lecturers")
                      ?.scrollIntoView({ behavior: "smooth" })
                  }
                  style={{
                    background: "transparent",
                    color: "#fff",
                    border: "1.5px solid rgba(255,255,255,0.35)",
                    borderRadius: 999,
                    padding: "14px 26px",
                    fontFamily: "'Inter', sans-serif",
                    fontWeight: 600,
                    fontSize: 15,
                    cursor: "pointer",
                  }}
                >
                  Meet our lecturers
                </button>
              </div>
            </div>

            <div className="og-fade-2" style={{ display: "flex", justifyContent: "center" }}>
              <SubjectOrbit />
            </div>
          </div>

          {/* What the institute actually offers.
              This replaces the old "1,200+ Students / 18 Courses / 92% Pass
              rate" block — those were invented figures that nothing in the
              system produced, so they could only ever be wrong. These four
              cards describe real features of the platform instead. */}
          <div
            className="og-fade-3 og-feature-grid"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: 16,
              marginTop: 56,
              paddingTop: 30,
              borderTop: "1px solid rgba(255,255,255,0.12)",
            }}
          >
            {[
              { Icon: Video, title: "Live classes", text: "Real-time online" },
              { Icon: PlaySquare, title: "Recorded lessons", text: "Watch anytime" },
              { Icon: BookOpen, title: "Study materials", text: "PDF notes" },
              { Icon: ClipboardCheck, title: "Quizzes & results", text: "Track progress" },
            ].map(({ Icon, title, text }) => (
              <div
                key={title}
                style={{
                  textAlign: "center",
                  padding: "22px 14px",
                  borderRadius: 14,
                  background: "rgba(255,255,255,0.04)",
                  border: "1px solid rgba(255,255,255,0.10)",
                }}
              >
                <div
                  style={{
                    width: 46,
                    height: 46,
                    margin: "0 auto 14px",
                    borderRadius: 12,
                    background: C.gold,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon size={22} color={C.navy} strokeWidth={2.2} />
                </div>
                <div style={{ color: "#ffffff", fontSize: 15, fontWeight: 700 }}>{title}</div>
                <div style={{ color: "#8fa3bd", fontSize: 12.5, marginTop: 4 }}>{text}</div>
              </div>
            ))}
          </div>
        </div>

        <style>{`
          @media (max-width: 860px) {
            .og-hero-grid { grid-template-columns: 1fr !important; }
            /* four across is too tight on a phone — two rows of two */
            .og-feature-grid { grid-template-columns: repeat(2, 1fr) !important; }
          }
        `}</style>
      </div>

      {/* WORK PROCESS */}
      <div
  style={{
    background: C.cream,
    padding: "72px 24px",
  }}
>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: 48 }}>
            <div style={{ display: "flex", justifyContent: "center" }}>
              <SectionEyebrow dark>How it works</SectionEyebrow>
            </div>
            <h2 style={{ fontFamily: "'Fraunces', serif", fontSize: "clamp(28px, 3.4vw, 40px)", color: "#000000", fontWeight: 600 }}>
              From browsing to achieving
            </h2>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 20 }} className="og-steps-grid">
            {WORK_STEPS.map((step, i) => (
              <div
                key={step.title}
                className="og-step-card"
                style={{
                  background: "#ffffff",
                  borderRadius: 18,
                  padding: "30px 24px",
                  border: `1px solid ${C.line}`,
                }}
              >
                <div
                  style={{
                    fontFamily: "'IBM Plex Mono', monospace",
                    fontSize: 12,
                    color: C.gold,
                    marginBottom: 14,
                  }}
                >
                  {String(i + 1).padStart(2, "0")}
                </div>
                <div
                  style={{
                    width: 52, height: 52, borderRadius: 14,
                    background: `rgba(255,146,4,0.15)`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    marginBottom: 18,
                  }}
                >
                  <step.icon size={24} color={C.gold} strokeWidth={1.7} />
                </div>
                <h4 style={{ fontFamily: "'Inter', sans-serif", fontWeight: 700, fontSize: 17, color: "#001845", marginBottom: 8 }}>
                  {step.title}
                </h4>
                <p style={{ color: C.slate, fontSize: 14.5, lineHeight: 1.6, fontFamily: "'Inter', sans-serif" }}>{step.text}</p>
              </div>
            ))}
          </div>
        </div>
        <style>{`
          @media (max-width: 900px) {
            .og-steps-grid { grid-template-columns: 1fr 1fr !important; }
          }
          @media (max-width: 560px) {
            .og-steps-grid { grid-template-columns: 1fr !important; }
          }
        `}</style>
      </div>






















    </div>
  );
}

/* ---------------- Contact tab content ---------------- */

function ContactSection() {
  const [formData, setFormData] = useState({
    address: "",
    email: "",
    name: "",
    subject: "",
    teacherName: "",
    telephone: "",
    message: "",
  });
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);

  // Contact details now come from the backend so an admin can change them.
  // The initial state matches what used to be hard-coded here, so the
  // section still renders correctly if the request is slow or fails.
  const [info, setInfo] = useState({
    phones: ["0112 820 095", "0112 820 096"],
    emails: ["oguru@gmail.com"],
    addressLines: ["Colombo, Sri Lanka"],
    intro: "Have questions or need support? We're always happy to help.",
  });

  useEffect(() => {
    API.get("/contact-info")
      .then((res) => {
        const data = res.data?.data;
        if (!data) return;
        setInfo({
          phones: data.phones?.length ? data.phones : [],
          emails: data.emails?.length ? data.emails : [],
          addressLines: data.addressLines?.length ? data.addressLines : [],
          intro: data.intro || "",
        });
      })
      .catch(() => {
        // Keep the defaults above — the public page must still render.
      });
  }, []);

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSubmit = async () => {
    setLoading(true);
    setSent(false);
    setError(false);
    
    try {
      // Using the backend API integration
      const res = await API.post("/contact", formData);
      
      if (res.data.success) {
        setSent(true);
        setTimeout(() => setSent(false), 3000);
        setFormData({ 
          address: "", 
          email: "", 
          name: "", 
          subject: "", 
          teacherName: "", 
          telephone: "", 
          message: "" 
        });
      } else {
        setError(true);
        setTimeout(() => setError(false), 3000);
      }
    } catch (err) {
      console.error("Contact form error:", err);
      setError(true);
      setTimeout(() => setError(false), 3000);
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = {
    width: "100%",
    border: `1.5px solid ${C.line}`,
    borderRadius: 12,
    padding: "12px 14px",
    fontFamily: "'Inter', sans-serif",
    fontSize: 14.5,
    color: C.ink,
    background: "#ffffff",
    outline: "none",
    transition: "border-color 0.2s ease",
  };
  const labelStyle = { fontFamily: "'Inter', sans-serif", fontWeight: 600, fontSize: 13.5, color: C.ink, marginBottom: 7, display: "block" };

  return (
    <div className="og-fade-in" style={{ background: C.cream, padding: "60px 24px 80px" }}>
      <div style={{ maxWidth: 1200, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 48 }}>
          <div style={{ display: "flex", justifyContent: "center" }}>
            <SectionEyebrow>Get in touch</SectionEyebrow>
          </div>
          <h2 style={{ fontFamily: "'Fraunces', serif", fontSize: "clamp(30px, 4vw, 46px)", color: C.ink, fontWeight: 600 }}>Contact Us</h2>
          <p style={{ color: C.slate, fontFamily: "'Inter', sans-serif", fontSize: 15.5, marginTop: 8 }}>
            We're here to help you on your learning journey.
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "0.85fr 1.4fr", gap: 24 }} className="og-contact-grid">
          {/* Info card */}
          <div style={{ background: C.navy, borderRadius: 22, padding: 36, color: "#fff" }}>
            <h3 style={{ fontFamily: "'Fraunces', serif", fontSize: 24, fontWeight: 600, marginBottom: 22 }}>Reach us directly</h3>
            <p style={{ color: "#a9b7d1", fontSize: 14.5, lineHeight: 1.7, marginBottom: 32, fontFamily: "'Inter', sans-serif" }}>
              {info.intro}
            </p>

            {[
              { Icon: Phone, title: "Phone", lines: info.phones },
              { Icon: Mail, title: "Email", lines: info.emails },
              { Icon: MapPin, title: "Location", lines: info.addressLines },
            ]
              .filter(({ lines }) => lines && lines.length)
              .map(({ Icon, title, lines }) => (
              <div key={title} style={{ display: "flex", gap: 16, marginBottom: 26 }}>
                <div style={{ width: 48, height: 48, borderRadius: 12, background: "rgba(255,146,4,0.14)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <Icon size={20} color={C.gold} />
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontFamily: "'Inter', sans-serif", fontSize: 14.5, marginBottom: 3 }}>{title}</div>
                  {lines.map((l) => (
                    <div key={l} style={{ color: "#9fb0cc", fontSize: 13.5, fontFamily: "'Inter', sans-serif" }}>{l}</div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Form card */}
          <div style={{ background: C.paper, borderRadius: 22, padding: 36, border: `1px solid ${C.line}` }}>
            <h3 style={{ fontFamily: "'Fraunces', serif", fontSize: 24, fontWeight: 600, color: C.ink, marginBottom: 22 }}>Send us a message</h3>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 }} className="og-form-grid">
              <div>
                <label style={labelStyle}>Your Address *</label>
                <input 
                  style={inputStyle} 
                  name="address" 
                  placeholder="Enter your address" 
                  value={formData.address} 
                  onChange={handleChange} 
                  disabled={loading}
                />
              </div>
              <div>
                <label style={labelStyle}>Your Email *</label>
                <input 
                  style={inputStyle} 
                  type="email" 
                  name="email" 
                  placeholder="Enter your email" 
                  value={formData.email} 
                  onChange={handleChange}
                  disabled={loading}
                />
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={labelStyle}>Name *</label>
                <input 
                  style={inputStyle} 
                  name="name" 
                  placeholder="Enter your name" 
                  value={formData.name} 
                  onChange={handleChange}
                  disabled={loading}
                />
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={labelStyle}>Subject *</label>
                <input 
                  style={inputStyle} 
                  name="subject" 
                  placeholder="Enter subject" 
                  value={formData.subject} 
                  onChange={handleChange}
                  disabled={loading}
                />
              </div>
              <div>
                <label style={labelStyle}>Teacher Name</label>
                <input 
                  style={inputStyle} 
                  name="teacherName" 
                  placeholder="Enter teacher name" 
                  value={formData.teacherName} 
                  onChange={handleChange}
                  disabled={loading}
                />
              </div>
              <div>
                <label style={labelStyle}>Telephone No</label>
                <input 
                  style={inputStyle} 
                  name="telephone" 
                  placeholder="Enter telephone no" 
                  value={formData.telephone} 
                  onChange={handleChange}
                  disabled={loading}
                />
              </div>
              <div style={{ gridColumn: "1 / -1" }}>
                <label style={labelStyle}>Message *</label>
                <textarea 
                  style={{ ...inputStyle, resize: "vertical", minHeight: 110 }} 
                  name="message" 
                  placeholder="Write your message here..." 
                  value={formData.message} 
                  onChange={handleChange}
                  disabled={loading}
                />
              </div>
            </div>

            <button
              onClick={handleSubmit}
              disabled={loading}
              style={{
                marginTop: 26,
                width: "100%",
                background: sent ? "#3fae63" : error ? "#e74c3c" : `linear-gradient(135deg, ${C.navy}, ${C.navyMid})`,
                color: "#fff",
                border: "none",
                borderRadius: 12,
                padding: "15px 0",
                fontFamily: "'Inter', sans-serif",
                fontWeight: 700,
                fontSize: 15,
                cursor: loading ? "not-allowed" : "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 10,
                transition: "background 0.25s ease",
                opacity: loading ? 0.7 : 1,
              }}
            >
              {loading ? (
                <>Sending...</>
              ) : sent ? (
                <><CheckCircle2 size={18} /> Message sent successfully!</>
              ) : error ? (
                <>Failed to send. Please try again.</>
              ) : (
                <><Send size={17} /> Send Message</>
              )}
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @media (max-width: 900px) {
          .og-contact-grid { grid-template-columns: 1fr !important; }
          .og-form-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}

/* ---------------- Lecturers tab content ---------------- */

function LecturersSection() {
  const [current, setCurrent] = useState(0);
  const [lecturers, setLecturers] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    const loadTeachers = async () => {
      try {
        const res = await API.get("/teachers");
        setLecturers(res.data || []);
      } catch (err) {
        console.log(err);
      }
    };
    loadTeachers();
  }, []);

  useEffect(() => {
    if (current >= lecturers.length) setCurrent(0);
  }, [lecturers, current]);

  const initialsOf = (name) =>
    (name || "")
      .split(" ")
      .map((w) => w[0])
      .join("")
      .substring(0, 2)
      .toUpperCase() || "T";

  const lect = lecturers[current];

  return (
    <div className="og-fade-in" style={{ background: C.cream, padding: "60px 24px 80px" }}>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 44 }}>
          <div style={{ display: "flex", justifyContent: "center" }}>
            <SectionEyebrow>Meet the team</SectionEyebrow>
          </div>
          <h2 style={{ fontFamily: "'Fraunces', serif", fontSize: "clamp(30px, 4vw, 46px)", color: C.ink, fontWeight: 600 }}>Our Lecturers</h2>
          <p style={{ color: C.slate, fontFamily: "'Inter', sans-serif", fontSize: 15.5, marginTop: 8 }}>
            Experienced, dedicated, and focused on your results.
          </p>
        </div>

        {!lect ? (
          <div style={{ textAlign: "center", padding: "40px 0", color: C.slate, fontFamily: "'Inter', sans-serif" }}>
            Lecturers will appear here once added.
          </div>
        ) : (
        <div style={{ position: "relative" }}>
          <div
            key={current}
            className="og-fade-in og-lecturer-grid"
            style={{
              background: C.paper,
              borderRadius: 26,
              border: `1px solid ${C.line}`,
              boxShadow: "0 20px 50px rgba(10,22,40,0.08)",
              padding: "44px",
              display: "grid",
              gridTemplateColumns: "260px 1fr",
              gap: 40,
              alignItems: "center",
              cursor: "pointer",
            }}
            onClick={() => navigate("/teacherprofile", { state: { teacherId: lect._id } })}
          >
            {/* Avatar */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
              <div
                style={{
                  width: 190, height: 190, borderRadius: "50%",
                  background: `linear-gradient(135deg, ${C.navy}, ${C.navyMid})`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  border: `4px solid ${C.gold}`,
                  overflow: "hidden",
                }}
              >
                {lect.image ? (
                  <img
                    src={lect.image}
                    alt={lect.name || "Lecturer"}
                    width="190"
                    height="190"
                    style={{ objectFit: "cover", width: "100%", height: "100%" }}
                  />
                ) : (
                  <span style={{ fontFamily: "'Fraunces', serif", fontSize: 52, color: "#fff", fontWeight: 600 }}>
                    {initialsOf(lect.name)}
                  </span>
                )}
              </div>
              <Pill style={{ background: `${C.gold}18`, color: C.goldDeep }}>{lect.subject || "General"}</Pill>
            </div>

            {/* Details */}
            <div>
              <h3 style={{ fontFamily: "'Fraunces', serif", fontSize: 28, fontWeight: 600, color: C.ink, marginBottom: 4 }}>{lect.name || "Teacher"}</h3>
              <div style={{ color: C.goldDeep, fontFamily: "'Inter', sans-serif", fontWeight: 700, fontSize: 14.5, marginBottom: 18 }}>
                {lect.subject ? `${lect.subject} Teacher` : "Subject Teacher"}
              </div>
              <p style={{ color: C.slate, fontSize: 15, lineHeight: 1.75, fontFamily: "'Inter', sans-serif", marginBottom: 26 }}>
                {lect.bio || `An experienced ${lect.subject || "subject"} teacher dedicated to helping students reach their full potential.`}
              </p>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, background: C.cream, borderRadius: 16, padding: "20px 8px" }}>
                {[
                  [GraduationCap, lect.experience ? `${lect.experience}+` : "5+", "Years experience"],
                  [Trophy, lect.grades && lect.grades.length > 0 ? lect.grades.length : "0", "Grades taught"],
                  [BookOpen, lect.subject || "General", "Speciality"],
                ].map(([Icon, val, label], i) => (
                  <div key={i} style={{ textAlign: "center", padding: "0 6px" }}>
                    <Icon size={22} color={C.navy} style={{ marginBottom: 6 }} />
                    <div style={{ fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, color: C.navy, fontSize: 15 }}>{val}</div>
                    <div style={{ fontSize: 11.5, color: C.slateLight, marginTop: 2 }}>{label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Arrows */}
          {lecturers.length > 1 && (
            <>
              <button
                onClick={() => setCurrent(current === 0 ? lecturers.length - 1 : current - 1)}
                className="og-arrow-btn"
                style={{ left: -22 }}
              >
                <ChevronLeft size={22} color={C.navy} />
              </button>
              <button
                onClick={() => setCurrent(current === lecturers.length - 1 ? 0 : current + 1)}
                className="og-arrow-btn"
                style={{ right: -22 }}
              >
                <ChevronRight size={22} color={C.navy} />
              </button>
            </>
          )}
        </div>
        )}

        {/* Dots */}
        {lecturers.length > 1 && (
          <div style={{ display: "flex", justifyContent: "center", gap: 10, marginTop: 30 }}>
            {lecturers.map((l, i) => (
              <button
                key={l._id || i}
                onClick={() => setCurrent(i)}
                style={{
                  width: i === current ? 26 : 10, height: 10, borderRadius: 999,
                  background: i === current ? C.gold : C.line, border: "none", cursor: "pointer",
                  transition: "all 0.25s ease",
                }}
              />
            ))}
          </div>
        )}
      </div>

      <style>{`
        .og-arrow-btn {
          position: absolute; top: 50%; transform: translateY(-50%);
          width: 52px; height: 52px; border-radius: 50%;
          background: #fff; border: 1px solid ${C.line};
          box-shadow: 0 10px 24px rgba(10,22,40,0.12);
          display: flex; align-items: center; justify-content: center;
          cursor: pointer;
        }
        @media (max-width: 800px) {
          .og-lecturer-grid { grid-template-columns: 1fr !important; text-align: center; }
          .og-arrow-btn { display: none; }
        }
      `}</style>
    </div>
  );
}

/* ---------------- Footer ---------------- */

function Footer({
  scrollToSection,
  homeRef,
  contactRef,
  lecturerRef,
}) {
  const footerLinks = [
    { label: "Home", id: "home", ref: homeRef },
    { label: "Contact Us", id: "contact", ref: contactRef },
    { label: "Our Lecturers", id: "lecturers", ref: lecturerRef },
  ];

  return (
    <footer style={{ background: C.navyDeep, color: "#c7d1e6", padding: "56px 24px 26px" }}>




<div
  style={{
    borderBottom: "1px solid rgba(255,255,255,0.08)",
    padding: "22px 0",
    marginBottom: "40px",
  }}
>
  <div
    style={{
      maxWidth: 1200,
      margin: "0 auto",
      display: "flex",
      justifyContent: "center",
      gap: 18,
      flexWrap: "wrap",
    }}
  >
    {SUBJECTS.map((s) => (
      <div
        key={s.name}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "10px 18px",
          borderRadius: 999,
          border: `1px solid ${s.color}40`,
          background: `${s.color}12`,
        }}
      >
        <s.Icon size={16} color={s.color} />
        <span
          style={{
            color: "#fff",
            fontSize: 14,
            fontWeight: 600,
            fontFamily: "'Inter', sans-serif",
          }}
        >
          {s.name}
        </span>
      </div>
    ))}
  </div>
</div>








      <div style={{ maxWidth: 1200, margin: "0 auto" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1.3fr 0.8fr 0.8fr 1fr", gap: 36 }} className="og-footer-grid">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <img
                src={logo}
                alt="O'Guru Logo"
                style={{
                  width: 50,
                  height: 50,
                  objectFit: "contain",
                }}
              />
              <span style={{ fontFamily: "'Fraunces', serif", fontSize: 18, color: "#fff", fontWeight: 600 }}>
                O'Guru <span style={{ color: C.gold }}>Online</span>
              </span>
            </div>
            <p style={{ fontSize: 13.5, lineHeight: 1.7, color: "#8fa3bd", maxWidth: 280, fontFamily: "'Inter', sans-serif" }}>
              Live online tuition in Physics, Chemistry, Combined Maths and Biology — taught by Sri Lanka's most trusted lecturers.
            </p>
            <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
              {[MessageCircle, Mail, Globe].map((Icon, i) => (
                <div key={i} style={{ width: 38, height: 38, borderRadius: 10, background: "rgba(255,255,255,0.06)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                  <Icon size={16} color="#c7d1e6" />
                </div>
              ))}
            </div>
          </div>

          <div>
            <h5 style={{ color: "#fff", fontFamily: "'Inter', sans-serif", fontSize: 14, fontWeight: 700, marginBottom: 16 }}>Quick Links</h5>
            {footerLinks.map(({ label, ref }) => (
              <button
                key={label}
                onClick={() => scrollToSection(ref)}
                style={{
                  display: "block",
                  background: "none",
                  border: "none",
                  color: "#8fa3bd",
                  fontFamily: "'Inter', sans-serif",
                  fontSize: 13.5,
                  padding: "6px 0",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <div>
            <h5 style={{ color: "#fff", fontFamily: "'Inter', sans-serif", fontSize: 14, fontWeight: 700, marginBottom: 16 }}>Subjects</h5>
            {SUBJECTS.map((s) => (
              <div key={s.name} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 0", color: "#8fa3bd", fontSize: 13.5, fontFamily: "'Inter', sans-serif" }}>
                <s.Icon size={14} color={s.color} /> {s.name}
              </div>
            ))}
          </div>

          <div>
            <h5 style={{ color: "#fff", fontFamily: "'Inter', sans-serif", fontSize: 14, fontWeight: 700, marginBottom: 16 }}>Contact</h5>
            <div style={{ display: "flex", gap: 8, alignItems: "center", padding: "6px 0", color: "#8fa3bd", fontSize: 13.5, fontFamily: "'Inter', sans-serif" }}>
              <Phone size={14} /> 0112 820 095
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", padding: "6px 0", color: "#8fa3bd", fontSize: 13.5, fontFamily: "'Inter', sans-serif" }}>
              <Mail size={14} /> oguru@gmail.com
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", padding: "6px 0", color: "#8fa3bd", fontSize: 13.5, fontFamily: "'Inter', sans-serif" }}>
              <MapPin size={14} /> Colombo, Sri Lanka
            </div>
          </div>
        </div>

        <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", marginTop: 40, paddingTop: 20, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
          <span style={{ fontSize: 12.5, color: "#5f7191", fontFamily: "'Inter', sans-serif" }}>© {new Date().getFullYear()} O'Guru Online Education. All rights reserved.</span>
          <span style={{ fontSize: 12.5, color: "#5f7191", fontFamily: "'Inter', sans-serif" }}>Made for students, by educators.</span>
        </div>
      </div>

      <style>{`
        @media (max-width: 900px) {
          .og-footer-grid { grid-template-columns: 1fr 1fr !important; }
        }
        @media (max-width: 560px) {
          .og-footer-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </footer>
  );
}

/* ---------------- Root component ---------------- */

export default function Home() {
  const [scrolled, setScrolled] = useState(false);

  const homeRef = useRef(null);
  const lecturerRef = useRef(null);
  const contactRef = useRef(null);

  const scrollToSection = (ref) => {
    ref.current?.scrollIntoView({
      behavior: "smooth",
    });
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div style={{ fontFamily: "'Inter', sans-serif", background: C.paper }}>
      <style>{FONTS}</style>
      <style>{`
        .og-fade-in { animation: ogSectionFade 0.4s ease-out both; }
        @keyframes ogSectionFade { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        * { box-sizing: border-box; }
        button:focus-visible, input:focus-visible, textarea:focus-visible {
          outline: 2px solid ${C.gold} !important;
          outline-offset: 2px;
        }
      `}</style>

      <div ref={homeRef}>
  <HomeSection
    scrolled={scrolled}
    scrollToSection={scrollToSection}
    homeRef={homeRef}
    lecturerRef={lecturerRef}
    contactRef={contactRef}
  />
</div>

      <div id="lecturers" ref={lecturerRef}>
        <LecturersSection />
      </div>

      <div id="contact" ref={contactRef}>
        <ContactSection />
      </div>

      <Footer
        scrollToSection={scrollToSection}
        homeRef={homeRef}
        lecturerRef={lecturerRef}
        contactRef={contactRef}
      />
    </div>
  );
}