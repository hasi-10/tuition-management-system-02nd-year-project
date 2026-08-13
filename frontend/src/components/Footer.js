import React from "react";
import { FaFacebook, FaInstagram, FaYoutube, FaTwitter } from "react-icons/fa";
import logo from "../assets/image-removebg-preview.png";

function Footer() {
  const year = new Date().getFullYear();

  const footerStyle = {
    backgroundColor: "#0a1628",
    color: "white",
    width: "100%",
    padding: "12px 20px",
    marginTop: "auto",
  };

  const containerStyle = {
    maxWidth: "1200px",
    margin: "auto",
  };

  // 🔥 THREE ITEMS WITH EQUAL SPACE
  const rowStyle = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "20px",
  };

  // LOGO (slightly bigger)
  const leftStyle = {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  };

  const logoStyle = {
    height: "55px", // 🔥 bigger logo
    objectFit: "contain",
  };

  const textStyle = {
    fontSize: "15px",
    fontWeight: "500",
  };

  // FOLLOW US SECTION
  const middleStyle = {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  };

  const iconsStyle = {
    display: "flex",
    gap: "12px",
    fontSize: "20px",
  };

  const iconStyle = {
    cursor: "pointer",
    transition: "0.3s",
  };

  const bottomStyle = {
    textAlign: "center",
    fontSize: "12px",
    marginTop: "8px",
    color: "#cfd3d7",
  };

  return (
    <footer style={footerStyle}>
      <div style={containerStyle}>

        {/* TOP ROW */}
        <div style={rowStyle}>

          {/* LOGO + TEXT */}
          <div style={leftStyle}>
            <img src={logo} alt="logo" style={logoStyle} />
            <span style={textStyle}>O’Guru Tuition System</span>
          </div>

          {/* FOLLOW US + ICONS */}
          <div style={middleStyle}>
            <span style={{ fontSize: "14px" }}>Follow us on</span>

            <div style={iconsStyle}>
              <FaFacebook style={iconStyle} />
              <FaInstagram style={iconStyle} />
              <FaYoutube style={iconStyle} />
              <FaTwitter style={iconStyle} />
            </div>
          </div>

        </div>

        {/* BOTTOM */}
        <div style={bottomStyle}>
          © {year} All Rights Reserved - O'ගුරු Online Institue
        </div>

      </div>
    </footer>
  );
}

export default Footer;