import { useState } from "react";
import API from "../services/api";
import React from "react";
import { useNavigate, NavLink } from "react-router-dom";
import logo from "../assets/image-removebg-preview.png";
import Footer from "../components/Footer";
import {
  FaPhoneAlt,
  FaEnvelope,
  FaPaperPlane,
  FaFacebookF,
  FaInstagram,
  FaWhatsapp,
  FaYoutube,
  FaGlobe,
  FaUser
} from "react-icons/fa";
import StudentProfileDropdown from "../components/StudentProfileDropdown";

function Contact() {

  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    address: "",
    email: "",
    name: "",
    subject: "",
    teacherName: "",
    telephone: "",
    message: "",
  });

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async () => {
    try {

      const res = await API.post("/contact", formData);

      alert(res.data.message);

      setFormData({
        address: "",
        email: "",
        name: "",
        subject: "",
        teacherName: "",
        telephone: "",
        message: "",
      });

    } catch (err) {

      alert("Failed to send message");

    }
  };
  return (
    <div
      style={{
        background: "#ffffff",
        minHeight: "100vh",
      }}
    >
      {/* Navbar */}

      <nav
  className="navbar navbar-expand-lg"
  style={{
    background: "#f2f2f2",
    height: "70px"
  }}
>
  <div className="container">

    <div className="navbar-nav">

      <button
        className="btn btn-link text-dark text-decoration-none me-3"
        onClick={() => navigate("/")}
      >
        Home
      </button>

     <NavLink
  to="/contact"
  className={({ isActive }) =>
    isActive
      ? "btn btn-outline-dark rounded-0 me-3"
      : "btn btn-link text-dark text-decoration-none me-3"
  }
>
  Contact
</NavLink>

      <button
        className="btn btn-link text-dark text-decoration-none me-3"
        onClick={() => navigate("/allteachers")}
      >
        Our Lecturers
      </button>


    </div>

    <div className="ms-auto">

      <button
        className="btn btn-dark me-3 px-4"
        onClick={() => navigate("/login")}
      >
        Login
      </button>

      <button
        className="btn btn-dark px-4"
        onClick={() => navigate("/register")}
      >
        Register
      </button>

    </div>

  </div>
</nav>

      {/* Heading */}

<div className="container text-center mt-4">

  <h1
    className="fw-bold"
    style={{
      fontSize: "70px",
      color: "black",
    }}
  >
    Contact Us
  </h1>

  <h3
    className="fw-normal mt-3"
    style={{ color: "black" }}
  >
    We're here to help you on your learning journey.
  </h3>



        <div
          className="mx-auto mt-3"
          style={{
            width: "90px",
            height: "4px",
            background: "#ffb000",
          }}
        ></div>

      </div>

      {/* Main Section */}

      <div className="container mt-5 mb-5">

        <div className="row">

          {/* Left Card */}

          <div className="col-lg-4">

            <div
              className="card border-0 shadow-lg rounded-4 h-100"
            >
              <div className="card-body p-5">

                <h1
                  className="fw-bold"
                  style={{ color: "#000000" }}
                >
                  Get In Touch
                </h1>

                <div
                  style={{
                    width: "60px",
                    height: "4px",
                    background: "#ffb000",
                    marginBottom: "20px",
                  }}
                ></div>

                <p
                  className="fw-semibold"
                  style={{ color: "#000000" }}
                >
                  Have questions or need support?
                  Reach out to us anytime.
                  We are always happy to help!
                </p>

                <div className="d-flex align-items-center mt-5">

                  <div
                    className="rounded-4 d-flex justify-content-center align-items-center"
                    style={{
                      width: "80px",
                      height: "80px",
                      background: "#eef2ff",
                    }}
                  >
                    <FaPhoneAlt
                      size={35}
                      color="#000000"
                    />
                  </div>

                  <div className="ms-4">

                    <h4
                      className="fw-bold"
                      style={{ color: "#000000" }}
                    >
                      Phone Number
                    </h4>

                    <h4>0112 820 095</h4>
                    <h4>0112 820 096</h4>

                  </div>

                </div>

                <div className="d-flex align-items-center mt-5">

                  <div
                    className="rounded-4 d-flex justify-content-center align-items-center"
                    style={{
                      width: "80px",
                      height: "80px",
                      background: "#eef2ff",
                    }}
                  >
                    <FaEnvelope
                      size={35}
                      color="#000000"
                    />
                  </div>

                  <div className="ms-4">

                    <h4
                      className="fw-bold"
                      style={{ color: "#000000" }}
                    >
                      Email Address
                    </h4>

                    <h5>o'guru@gmail.com</h5>

                  </div>

                </div>

                

              </div>

            </div>

          </div>

          {/* Right Card */}

          <div className="col-lg-8 mt-4 mt-lg-0">

            <div className="card border-0 shadow-lg rounded-4">

              <div className="card-body p-5">

                <h1
                  className="fw-bold"
                  style={{ color: "#000000" }}
                >
                  Send Us a Message
                </h1>

                <div className="row mt-4">

                  <div className="col-md-6 mb-4">

                    <label
                      className="fw-bold mb-2"
                      style={{ color: "#000000" }}
                    >
                      Your Address *
                    </label>

                    <input
  type="text"
  name="address"
  className="form-control form-control-lg"
  placeholder="Enter your Address"
  value={formData.address}
  onChange={handleChange}
/>

                  </div>

                  <div className="col-md-6 mb-4">

                    <label
                      className="fw-bold mb-2"
                      style={{ color: "#000000" }}
                    >
                      Your Email *
                    </label>

                   <input
  type="email"
  name="email"
  className="form-control form-control-lg"
  placeholder="Enter your Email"
  value={formData.email}
  onChange={handleChange}
/>
                  </div>

                  <div className="col-12 mb-4">

                    <label
                      className="fw-bold mb-2"
                      style={{ color: "#000000" }}
                    >
                      Name *
                    </label>

                    <input
  type="text"
  name="name"
  className="form-control form-control-lg"
  placeholder="Enter your Name"
  value={formData.name}
  onChange={handleChange}
/>

                  </div>

                  <div className="col-12 mb-4">

                    <label
                      className="fw-bold mb-2"
                      style={{ color: "#000000" }}
                    >
                      Subject *
                    </label>

                   <input
  type="text"
  name="subject"
  className="form-control form-control-lg"
  placeholder="Enter Subject"
  value={formData.subject}
  onChange={handleChange}
/>
                  </div>

                  <div className="col-12 mb-4">

                    <label
                      className="fw-bold mb-2"
                      style={{ color: "#000000" }}
                    >
                      Teacher Name
                    </label>

                   <input
  type="text"
  name="teacherName"
  className="form-control form-control-lg"
  placeholder="Enter Teacher Name"
  value={formData.teacherName}
  onChange={handleChange}
/>

                  </div>

                  <div className="col-12 mb-4">

                    <label
                      className="fw-bold mb-2"
                      style={{ color: "#000000" }}
                    >
                      Telephone No
                    </label>

                 <input
  type="text"
  name="telephone"
  className="form-control form-control-lg"
  placeholder="Enter Telephone No"
  value={formData.telephone}
  onChange={handleChange}
/>

                  </div>

                  <div className="col-12">

                    <label
                      className="fw-bold mb-2"
                      style={{ color: "#000000" }}
                    >
                      Message *
                    </label>

                   <textarea
  rows="5"
  name="message"
  className="form-control"
  placeholder="Create a message here..."
  value={formData.message}
  onChange={handleChange}
></textarea>

                  </div>

                </div>

                <div className="text-center mt-5">

                  <button
  className="btn btn-primary btn-lg px-5 rounded-3"
  style={{
    background: "#0026a3",
    minWidth: "320px",
  }}
  onClick={handleSubmit}
>
                    <FaPaperPlane className="me-2" />
                    Send Message
                  </button>

                </div>

              </div>

            </div>

          </div>

        </div>

      </div>

      {/* Footer */}

<Footer />

    </div>
  );
}

export default Contact;