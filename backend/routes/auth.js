const express = require("express");
const router = express.Router();

const User = require("../models/User");
const Teacher = require("../models/Teacher/teacher");
const { syncCoursesForTeacher } = require("../utils/courseSync");


const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const transporter = require("../config/email");
const PasswordReset = require("../models/PasswordReset");

// ================= REGISTER STUDENT =================
router.post("/register", async (req, res) => {
  try {
    const { name, dob, email, phone, password } = req.body;

    const existingUser = await User.findOne({
      email: email.trim(),
    });

    if (existingUser) {
      return res.status(400).json({
        message: "User already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password.trim(), 10);

    const newUser = new User({
      name,
      dob,
      email: email.trim(),
      phone,
      password: hashedPassword,
      role: "student",
    });

    await newUser.save();

    res.status(201).json({
      message: "Registration successful",
    });

  } catch (err) {
    console.log(err);

    res.status(500).json({
      message: "Registration failed",
    });
  }
});

// ================= LOGIN =================
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;










// TEMPORARY ADMIN LOGIN
// Credentials are unchanged. What changed is the identity handed back: this
// used to issue the literal string "temp-admin" as the user id, which is not
// an ObjectId — so nothing could ever be addressed to the admin. Concretely:
//
//   * GET /api/notifications/recipient/temp-admin returned HTTP 500
//     ("Cast to ObjectId failed"), which the admin bell hit every 30s.
//   * User.find({ role: "admin" }) matched nothing, so the one admin-facing
//     notification (PrintedMaterialRequested) was never actually created.
//   * There was no admin document, so admin settings had nowhere to persist.
//
// The admin is now backed by a real User document, created on first login and
// reused thereafter. Nothing else about the login contract changes: same
// credentials, same response shape, same role.
if (
  email === "admin@gmail.com" &&
  password === "admin123"
) {
  let adminUser = await User.findOne({ email: "admin@gmail.com", role: "admin" });

  if (!adminUser) {
    adminUser = await User.create({
      name: "Administrator",
      email: "admin@gmail.com",
      // Stored hashed like every other account. The branch above is still what
      // authenticates this login, so this is not a second way in.
      password: await bcrypt.hash("admin123", 10),
      role: "admin",
    });
  }

  const token = jwt.sign(
    {
      id: adminUser._id,
      role: "admin",
    },
    "secretkey"
  );

  return res.json({
    token,
    role: "admin",
    userId: adminUser._id,
    email: adminUser.email,
    name: adminUser.name,
  });
}















    const user = await User.findOne({
      email: email.trim(),
    });

    if (!user) {
      return res.status(400).json({
        message: "User not found",
      });
    }

    const isMatch = await bcrypt.compare(
      password.trim(),
      user.password
    );

    if (!isMatch) {
      return res.status(400).json({
        message: "Invalid password",
      });
    }

    const token = jwt.sign(
      {
        id: user._id,
        role: user.role,
      },
      "secretkey"
    );

  






// Teacher login
if (user.role === "teacher") {

  const teacher = await Teacher.findOne({
    userId: user._id,
  });

  if (!teacher) {
    return res.status(404).json({
      message: "No teacher profile found for this account. Please contact an administrator.",
    });
  }

  return res.json({
    token,

    role: user.role,

    userId: user._id,
    teacherId: teacher._id,

    email: user.email,
    name: user.name,
  });
}

// Student/Admin login
res.json({
  token,

  role: user.role,

  userId: user._id,

  email: user.email,
  name: user.name,
});













  } catch (err) {
    console.log(err);

    res.status(500).json({
      message: "Login failed",
    });
  }
});

// ================= CREATE TEACHER =================
router.post("/create-teacher", async (req, res) => {
  try {
    const {
  name,
  email,
  phone,
  password,
  subject,
  grades,
  alBatches,
  gradeSchedules,
  dob,
  nic,
  address,
} = req.body;

    // Check if teacher already exists
    const existingTeacher = await User.findOne({
      email: email.trim(),
    });

    if (existingTeacher) {
      return res.status(400).json({
        message: "Teacher with this email already exists",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password.trim(), 10);

    // Create login account
    const teacherUser = new User({
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      password: hashedPassword,
      role: "teacher",
    });

    await teacherUser.save();

    // Create teacher profile
  const teacherProfile = new Teacher({
  userId: teacherUser._id,

  name: name.trim(),
  email: email.trim(),
  phone: phone.trim(),

  dob,
  nic,
  address,

  subject,
  grades,
  alBatches: alBatches || [],

  bio: "",
  schedule: [],
});

    await teacherProfile.save();

    await syncCoursesForTeacher(teacherProfile, gradeSchedules);

    res.status(201).json({
      message: "Teacher Created Successfully",
      teacher: teacherProfile,
    });

  } catch (err) {
    console.log(err);

    res.status(500).json({
      message: "Error creating teacher",
      error: err.message,
    });
  }
});

// ================= CHANGE PASSWORD =================
router.put("/change-password", async (req, res) => {
  try {
    const { email, currentPassword, newPassword } = req.body;

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const isMatch = await bcrypt.compare(
      currentPassword,
      user.password
    );

    if (!isMatch) {
      return res.status(400).json({
        message: "Current password is incorrect",
      });
    }

    const hashedPassword = await bcrypt.hash(
      newPassword,
      10
    );

    user.password = hashedPassword;

    await user.save();

    res.json({
      message: "Password updated successfully",
    });

  } catch (err) {
    console.log(err);

    res.status(500).json({
      message: "Server Error",
    });
  }
});

router.get("/profile/:email", async (req, res) => {
  try {
    const email = req.params.email;




















    const user = await User.findOne({
      email: email.trim(),
    }).select("-password");

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.json({
      success: true,
      data: user,
    });

  } catch (err) {
    console.log(err);
    res.status(500).json({
      message: "Server Error",
    });
  }
});

// ================= SEND RESET CODE =================
router.post("/send-reset-code", async (req, res) => {
  try {
    const { email } = req.body;

    // Check user
    const user = await User.findOne({
      email: email.trim(),
    });

    if (!user) {
      return res.status(404).json({
        message: "Email not found",
      });
    }

    // Generate 4-digit OTP
    const otp = Math.floor(
      1000 + Math.random() * 9000
    ).toString();

    // Remove old OTP
    await PasswordReset.deleteMany({
      email: email.trim(),
    });

    // Save new OTP (10 minutes)
    await PasswordReset.create({
      email: email.trim(),
      otp,
      expiresAt: new Date(
        Date.now() + 10 * 60 * 1000
      ),
    });

    // Send email
    await transporter.sendMail({
      from: `"OGuru Tuition System" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Password Reset Verification Code",
      html: `
        <h2>OGuru Tuition Management System</h2>

        <p>Your verification code is:</p>

        <h1 style="color:#0d6efd;">
          ${otp}
        </h1>

        <p>
          This code will expire in
          <strong>10 minutes</strong>.
        </p>

        <p>
          If you didn't request this,
          please ignore this email.
        </p>
      `,
    });

    res.json({
      message:
        "Verification code sent successfully.",
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: "Failed to send verification code",
    });

  }
});

// ================= VERIFY RESET CODE =================
router.post("/verify-reset-code", async (req, res) => {
  try {

    const { email, code } = req.body;

    const reset = await PasswordReset.findOne({
      email: email.trim(),
      otp: code,
    });

    if (!reset) {
      return res.status(400).json({
        message: "Invalid verification code",
      });
    }

    // Check expiry
    if (new Date() > reset.expiresAt) {

      await PasswordReset.deleteOne({
        _id: reset._id,
      });

      return res.status(400).json({
        message: "Verification code has expired",
      });

    }

    res.json({
      success: true,
      message: "Verification successful",
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: "Verification failed",
    });

  }
});

// ================= RESET PASSWORD =================
router.post("/reset-password", async (req, res) => {
  try {

    const { email, password } = req.body;

    const reset = await PasswordReset.findOne({
      email: email.trim(),
    });

    if (!reset) {
      return res.status(400).json({
        message: "Verification required",
      });
    }

    const user = await User.findOne({
      email: email.trim(),
    });

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const hashedPassword = await bcrypt.hash(
      password,
      10
    );

    user.password = hashedPassword;

    await user.save();

    // Remove used OTP
    await PasswordReset.deleteOne({
      _id: reset._id,
    });

    res.json({
      success: true,
      message: "Password reset successfully",
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      message: "Failed to reset password",
    });

  }
});
module.exports = router;