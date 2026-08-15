// This network's DNS resolver intermittently fails MongoDB Atlas's SRV
// lookup (querySrv ENOTFOUND) when Node tries IPv6 first or hits a flaky
// local resolver, even though the OS resolver and a plain IPv4 lookup
// succeed every time. Pointing at public resolvers + forcing IPv4 first
// fixes it durably regardless of how the process is launched (node,
// nodemon, npm start/dev) instead of relying on a CLI flag being
// remembered each time.
const dns = require("node:dns/promises");
dns.setServers(["1.1.1.1", "8.8.8.8"]);
dns.setDefaultResultOrder("ipv4first");

require("dotenv").config();

const contactRoutes = require("./routes/contact");
// Contact Us details shown on the Home page — public read, admin-only write.
// Separate from contactRoutes above, which receives the contact FORM.
const contactInfoRoutes = require("./routes/contactInfoRoutes");
const studentProfileRoutes = require("./routes/studentProfile");
const paymentRoutes = require("./routes/payment");
const quizRoutes = require("./routes/quizRoutes");
const submissionRoutes = require("./routes/submissionRoutes");

const teacherRoutes = require("./routes/Teacher/teacher");

const enrollmentRoutes = require("./routes/Enrollment/enrollment");
const myTimetableRoutes = require("./routes/Student/myTimetable");

const courseRoutes = require("./routes/Course/course");
const teacherRequestRoutes = require("./routes/teacherRequestRoutes");
const sessionRoutes = require("./routes/sessionRoutes");
const recordingRoutes = require("./routes/recordingRoutes");
const recordingUploadRoutes = require("./routes/recordingUploadRoutes");
const youtubeRoutes = require("./routes/youtube");
const recordingsRoutes = require("./routes/recordingsRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const attendanceReportRoutes = require("./routes/attendanceReportRoutes");
const attendanceRoutes = require("./routes/attendanceRoutes");
const attendanceAnalyticsRoutes = require("./routes/attendanceAnalyticsRoutes");
const adminAttendanceRoutes = require("./routes/adminAttendanceRoutes");
const dashboardRoutes = require("./routes/DashboardRoutes");
const studyMaterialRoutes = require("./routes/studyMaterialRoutes");
const studentMaterialSubmissionRoutes = require("./routes/studentMaterialSubmissionRoutes");
const materialRequestRoutes = require("./routes/materialRequestRoutes");
const assessmentRoutes = require("./routes/assessmentRoutes");
const resultsRoutes = require("./routes/resultsRoutes");
const marksAnalyticsRoutes = require("./routes/marksAnalyticsRoutes");
const { startSessionScheduler } = require("./utils/sessionScheduler");

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

const adminStudentRoutes = require("./routes/adminStudents");

const app = express();







// Middleware
app.use(cors());
app.use(express.json());


app.use("/uploads", express.static("uploads"));

app.use("/uploads", express.static(path.join(__dirname, "uploads")));
app.use("/api/contact", contactRoutes);
app.use("/api/contact-info", contactInfoRoutes);
app.use("/api/profile", studentProfileRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/quizzes", quizRoutes);
app.use("/api/submissions", submissionRoutes);
app.use("/api/teachers", teacherRoutes);
app.use("/api/courses", courseRoutes);

app.use("/api/enrollments", enrollmentRoutes);
app.use("/api/my-timetable", myTimetableRoutes);
app.use("/api/teacher-requests", teacherRequestRoutes);
app.use("/api/sessions", sessionRoutes);
app.use("/api/sessions", recordingRoutes);
app.use("/api/recordings", recordingUploadRoutes);
app.use("/api/recordings", recordingsRoutes);
app.use("/api/youtube", youtubeRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/attendance-reports", attendanceReportRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/attendance-analytics", attendanceAnalyticsRoutes);
app.use("/api/admin-attendance", adminAttendanceRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/study-materials", studyMaterialRoutes);
app.use("/api/student-submissions", studentMaterialSubmissionRoutes);
app.use("/api/material-requests", materialRequestRoutes);
app.use("/api/assessments", assessmentRoutes);
app.use("/api/results", resultsRoutes);
app.use("/api/marks-analytics", marksAnalyticsRoutes);

app.use("/api/submissions", submissionRoutes);


app.use("/api/admin", adminStudentRoutes);

// Routes
const authRoutes = require("./routes/auth");
app.use("/api/auth", authRoutes);






mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("MongoDB Connected ✅");
    // Only start once actually connected, rather than relying on Mongoose's
    // command buffering — these run real queries right away at boot.
    startSessionScheduler();
  })
  .catch((err) => console.log("DB Error:", err));





// Test route
app.get("/", (req, res) => {
  res.send("API is running...");
});

// Start server
app.listen(5000, () => {
  console.log("Server running on port 5000");
});