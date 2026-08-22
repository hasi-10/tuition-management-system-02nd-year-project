// An Atlas mongodb+srv:// string makes the driver resolve an SRV record
// before it can connect at all. Two DIFFERENT things have broken that here:
//
//   * the local resolver answering slowly/failing when Node tried IPv6 first
//       -> querySrv ENOTFOUND
//   * outbound DNS to public resolvers being blocked on this network
//       -> querySrv ECONNREFUSED
//
// Unconditionally pinning DNS to 1.1.1.1/8.8.8.8 fixed the first and CAUSED
// the second: on a managed network (this machine's resolver is a private
// 10.x address) the system resolver is often the only one permitted to leave
// the machine, so forcing traffic to public resolvers gets refused.
//
// So the resolver is now CHOSEN at boot rather than assumed: use the system
// one when it can answer the lookup, and fall back to public resolvers only
// when it genuinely cannot.
const dns = require("node:dns/promises");
const { Resolver } = require("node:dns/promises");

// Safe on any network, and what fixed the original IPv6-first failure.
dns.setDefaultResultOrder("ipv4first");

const FALLBACK_DNS = [
  ["1.1.1.1", "8.8.8.8"],
  ["8.8.8.8"],
  ["9.9.9.9"],
];

// Derives the SRV name the driver will look up, without touching credentials.
function srvNameFor(uri) {
  if (!uri || !uri.startsWith("mongodb+srv://")) return null;
  const host = (uri.split("@")[1] || "").split("/")[0].split("?")[0];
  return host ? `_mongodb._tcp.${host}` : null;
}

async function selectWorkingResolver(uri) {
  const srvName = srvNameFor(uri);
  // A non-SRV (mongodb://) string needs no lookup — leave DNS untouched.
  if (!srvName) return;

  try {
    await new Resolver().resolveSrv(srvName);
    return; // System DNS works. Do not override it.
  } catch (err) {
    console.log(`[dns] System resolver could not resolve the Atlas SRV record (${err.code}). Trying public resolvers...`);
  }

  for (const servers of FALLBACK_DNS) {
    try {
      const probe = new Resolver();
      probe.setServers(servers);
      await probe.resolveSrv(srvName);
      dns.setServers(servers);
      console.log(`[dns] Using fallback resolver: ${servers.join(", ")}`);
      return;
    } catch (_) {
      // Try the next one.
    }
  }

  console.log("[dns] No resolver could answer the Atlas SRV lookup — this is a local network/DNS problem, not a configuration one.");
}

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
const adminSettingsRoutes = require("./routes/adminSettings");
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

// Provider-agnostic file serving (Google Drive / local). Additive — the static
// /uploads mounts above are untouched and still serve every existing file
// exactly as before.
app.use("/api/files", require("./routes/fileRoutes"));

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
app.use("/api/admin/settings", adminSettingsRoutes);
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






// A DNS/network blip at the exact moment the process boots used to kill the
// connection permanently — it logged "DB Error" once and never tried again,
// leaving the API up with no database until someone restarted it by hand.
// Retried with backoff instead, after picking a resolver that actually works.
const MAX_DB_ATTEMPTS = 5;

async function connectToDatabase(attempt = 1) {
  try {
    if (!process.env.MONGODB_URI) {
      console.log("DB Error: MONGODB_URI is not set — check backend/.env");
      return;
    }

    await selectWorkingResolver(process.env.MONGODB_URI);
    await mongoose.connect(process.env.MONGODB_URI);

    console.log("MongoDB Connected ✅");
    // Only start once actually connected, rather than relying on Mongoose's
    // command buffering — these run real queries right away at boot.
    startSessionScheduler();
  } catch (err) {
    console.log(`DB Error (attempt ${attempt}/${MAX_DB_ATTEMPTS}):`, err.message);

    if (attempt >= MAX_DB_ATTEMPTS) {
      console.log("Could not reach MongoDB Atlas. The API is running, but database routes will fail until the connection recovers.");
      return;
    }

    const delayMs = Math.min(30000, 2000 * 2 ** (attempt - 1));
    console.log(`Retrying in ${delayMs / 1000}s...`);
    setTimeout(() => connectToDatabase(attempt + 1), delayMs);
  }
}

connectToDatabase();





// Test route
app.get("/", (req, res) => {
  res.send("API is running...");
});

// Start server
app.listen(5000, () => {
  console.log("Server running on port 5000");
});