import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import Timetable from "./pages/Timetable";
import Login from "./pages/Login";

import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import VerifyCode from "./pages/VerifyCode";
import ResetPassword from "./pages/ResetPassword";

import StudentDashboard from "./pages/StudentDashboard";
import ProtectedRoute from "./components/ProtectedRoute";
import StudentProfile from "./pages/StudentProfile";
import Payment from "./pages/Payment";
import PaymentSuccess from "./pages/PaymentSuccess";
import MyCourses from "./pages/MyCourses";
import StudentAttendance from "./pages/StudentAttendance";
import PaymentOptions from "./pages/PaymentOptions";
import BankSlipUpload from "./pages/BankSlipUpload";
import AllTeachers from "./pages/AllTeachers";
import StudentTeachers from "./pages/StudentTeachers";
import StudentResult from "./pages/StudentResult";
import StudentQuizResults from "./pages/StudentQuizResults";
import QuizResultDetails from "./pages/QuizResultDetails";
import StudentMaterialTracking from "./pages/StudentMaterialTracking";
// One Order Material page, shared by all three roles — it renders the
// sidebar/top bar and the actions appropriate to the logged-in role.
import OrderMaterial from "./pages/OrderMaterial";
import OLTeachers from "./pages/OLTeachers";
import ALTeachers from "./pages/ALTeachers";
import TeacherProfile from "./pages/TeacherProfile";
import QuizInstructions from "./pages/QuizInstructions";
import QuizStart from "./pages/QuizStart";
import QuizQuestions from "./pages/QuizQuestions";
import QuizResults from "./pages/QuizResults";
import QuizReview from "./pages/QuizReview";
import TeacherDashboard from "./pages/teacher/TeacherDashboard";
import TeacherQuizzes from "./pages/teacher/TeacherQuizzes";
import CreateQuiz from "./pages/teacher/CreateQuiz";
import TeacherViewQuiz from "./pages/teacher/TeacherViewQuiz";
import EditQuiz from "./pages/teacher/EditQuiz";
import TeacherSubmissions from "./pages/teacher/TeacherSubmissions";
import SubmissionDetails from "./pages/teacher/SubmissionDetails";
import EditProfile from "./pages/teacher/EditProfile";
import TeacherClasses from "./pages/teacher/TeacherClasses";
import TeacherAttendance from "./pages/teacher/TeacherAttendance";
import TeacherAttendanceList from "./pages/teacher/TeacherAttendanceList";
import TeacherAttendanceAnalytics from "./pages/teacher/TeacherAttendanceAnalytics";
import TeacherUploadRecording from "./pages/teacher/TeacherUploadRecording";
import TeacherStudyMaterials from "./pages/teacher/TeacherStudyMaterials";
import StudentStudyMaterials from "./pages/StudentStudyMaterials";
import StudentRequests from "./pages/StudentRequests";
import TeacherClassRecordings from "./pages/teacher/TeacherClassRecordings";
import ClassRecordings from "./pages/ClassRecordings";
import CourseRecordings from "./pages/CourseRecordings";
import TeacherStartClass from "./pages/teacher/TeacherStartClass";import TeacherMyProfile from "./pages/teacher/TeacherMyProfile";
import CreateCourse from "./pages/teacher/CreateCourse";


import Settings from "./pages/Settings";
import AdminAttendanceDetails from "./pages/admin/AdminAttendanceDetails";
import AdminAttendanceManagement from "./pages/admin/AdminAttendanceManagement";
import AdminStudyMaterials from "./pages/admin/AdminStudyMaterials";
import StudyMaterialDetails from "./pages/admin/StudyMaterialDetails";
import AdminDeliveryTracking from "./pages/admin/AdminDeliveryTracking";
import DeliveryDetails from "./pages/admin/DeliveryDetails";
import AdminPaymentReports from "./pages/admin/AdminPaymentReports";
import TeacherPaymentReports from "./pages/teacher/TeacherPaymentReports";
import AdminSettings from "./pages/admin/AdminSettings";
import AdminMessages from "./pages/admin/AdminMessages";
import AdminMyProfile from "./pages/admin/AdminProfile";






import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminTeachers from "./pages/admin/AdminTeachers";

import AdminTeacherProfile from "./pages/admin/AdminTeacherProfile";
import AdminEditTeacher from "./pages/admin/AdminEditTeacher";
import AdminStudents from "./pages/admin/AdminStudents";
import AdminStudentProfile from "./pages/admin/AdminStudentProfile";
import AdminPayments from "./pages/admin/AdminPayments";
import PaymentDetails from "./pages/admin/PaymentDetails";
import AdminQuizzes from "./pages/admin/AdminQuizzes";
import AdminQuizDetails from "./pages/admin/AdminQuizDetails";
import AdminCreateQuiz from "./pages/admin/AdminCreateQuiz";
import AdminAddTeacher from "./pages/admin/AdminAddTeacher";
import AdminOnlineClasses from "./pages/admin/AdminOnlineClasses";
import AdminUploadRecording from "./pages/admin/AdminUploadRecording";
import AdminClassRecordings from "./pages/admin/AdminClassRecordings";
import AdminRecordingRecords from "./pages/admin/AdminRecordingRecords";
import AdminClassTimetable from "./pages/admin/AdminClassTimetable";
import TeacherStudent from "./pages/teacher/TeacherStudent";

import TeacherResults from "./pages/teacher/TeacherResults";
import TeacherAssessments from "./pages/teacher/TeacherAssessments";
import AdminAssessments from "./pages/admin/AdminAssessments";
import TeacherPayment from "./pages/teacher/TeacherPayment";

import MyTimetable from "./pages/MyTimetable";
import TeacherSettings from "./pages/teacher/TeacherSettings";


import TeacherMaterialTracking from "./pages/teacher/TeacherMaterialTracking";
import TeacherRequests from "./pages/teacher/TeacherRequests";
import AdminRequests from "./pages/admin/AdminRequests";


function App() {
  return (
    <BrowserRouter>
      <Routes>


<Route path="/teacher-settings" element={<TeacherSettings />} />




        <Route path="/" element={<Home />} />
       
        <Route path="/timetable" element={<Timetable />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/verify-code" element={<VerifyCode />} />
        <Route path="/reset-password" element={<ResetPassword />} />
      

<Route path="/studentdashboard" element={<StudentDashboard />} />

<Route path="/mycourses" element={<MyCourses />} />

        <Route path="/studentprofile" element={<StudentProfile />} />
        <Route path="/payment" element={<Payment />} />
        <Route path="/paymentsuccess" element={<PaymentSuccess />} />
     
        <Route path="/payment-options" element={<PaymentOptions />} />
        <Route path="/bank-slip-upload" element={<BankSlipUpload />} />
        <Route path="/allteachers" element={<AllTeachers />} />
        <Route path="/olteachers" element={<OLTeachers />} />
        <Route path="/alteachers" element={<ALTeachers />} />
        <Route path="/teacherprofile" element={<TeacherProfile />} />
        {/* Quiz flow routes live further down, wrapped in ProtectedRoute —
            duplicate unprotected registrations were removed from here.
            QuizInstructions/QuizStart are controlled modals (need show/
            quizData/onClose props from MyCourses.js) and rendered blank
            when matched bare like this; QuizQuestions/QuizResults/
            QuizReview worked but bypassed the student-only auth check. */}
        <Route path="/class-recordings" element={<ClassRecordings />}/>        


<Route path="/teacher-payment" element={<TeacherPayment />} />
<Route path="/teacher-payment-reports" element={<TeacherPaymentReports />} />



<Route
  path="/teacher-submissions"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <TeacherSubmissions />
    </ProtectedRoute>
  }
/>




<Route path="/teacher-students" element={<TeacherStudent />} />




        
        <Route
  path="/admin-teacher-profile/:id"
  element={<AdminTeacherProfile />}
/>

        <Route path="/admin-teacher-profile" element={<AdminTeacherProfile />} />
        
<Route
  path="/admin-edit-teacher/:id"
  element={<AdminEditTeacher />}
/>


        <Route path="/adminstudents" element={<AdminStudents />} />
        <Route path="/admin-student-profile" element={<AdminStudentProfile />} />
        <Route
  path="/admin-payments"
  element={<AdminPayments />}
/>
        <Route path="/payment-details/:id" element={<PaymentDetails />} />
        <Route path="/adminquizzes" element={<AdminQuizzes />} />
        <Route path="/admin-quiz-details" element={<AdminQuizDetails />} />


<Route path="/teacher-material-tracking" element={<TeacherMaterialTracking />} />
<Route path="/teacher-requests" element={<TeacherRequests />} />



<Route path="/my-timetable"element={<MyTimetable/>}/>





        <Route
  path="/studentprofile"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <StudentProfile />
    </ProtectedRoute>
  }
/>
<Route
  path="/payment"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <Payment />
    </ProtectedRoute>
  }
/>
<Route
  path="/paymentsuccess"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <PaymentSuccess />
    </ProtectedRoute>
  }
/>
<Route
  path="/student-attendance"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <StudentAttendance />
    </ProtectedRoute>
  }
/>
<Route
  path="/mycourses"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <MyCourses />
    </ProtectedRoute>
  }
/>
<Route
  path="/student-teachers"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <StudentTeachers />
    </ProtectedRoute>
  }
/>
<Route
  path="/results"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <StudentResult />
    </ProtectedRoute>
  }
/>
<Route
  path="/student-quiz-results"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <StudentQuizResults />
    </ProtectedRoute>
  }
/>
<Route
  path="/quiz-result/:submissionId"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <QuizResultDetails />
    </ProtectedRoute>
  }
/>
<Route
  path="/order-material"
  element={
    <ProtectedRoute allowedRoles={["student", "teacher", "admin"]}>
      <OrderMaterial />
    </ProtectedRoute>
  }
/>
<Route
  path="/material-tracking"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <StudentMaterialTracking />
    </ProtectedRoute>
  }
/>
<Route
  path="/payment-options"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <PaymentOptions />
    </ProtectedRoute>
  }
/>
<Route
  path="/bank-slip-upload"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <BankSlipUpload />
    </ProtectedRoute>
  }
/>
<Route
  path="/allteachers"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <AllTeachers />
    </ProtectedRoute>
  }
/>
<Route
  path="/olteachers"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <OLTeachers />
    </ProtectedRoute>
  }
/>
<Route
  path="/alteachers"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <ALTeachers />
    </ProtectedRoute>
  }
/>
<Route
  path="/quiz-instructions"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <QuizInstructions />
    </ProtectedRoute>
  }
/>

<Route
  path="/quiz-start"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <QuizStart />
    </ProtectedRoute>
  }
/>

<Route
  path="/quiz-questions"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <QuizQuestions />
    </ProtectedRoute>
  }
/>

<Route
  path="/quiz-results"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <QuizResults />
    </ProtectedRoute>
  }
/>

<Route
  path="/quiz-review"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <QuizReview />
    </ProtectedRoute>
  }
/>
<Route
  path="/teacher-dashboard"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <TeacherDashboard />
    </ProtectedRoute>
  }
/>
<Route
  path="/teacher-quizzes"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <TeacherQuizzes />
    </ProtectedRoute>
  }
/>
<Route
  path="/teacher/create-quiz"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <CreateQuiz />
    </ProtectedRoute>
  }
/>
<Route
  path="/teacher/view-quiz/:id"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <TeacherViewQuiz />
    </ProtectedRoute>
  }
/>
<Route
  path="/teacher/edit-quiz/:id"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <EditQuiz />
    </ProtectedRoute>
  }
/>
<Route
  path="/teacher/submissions/:quizId"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <TeacherSubmissions />
    </ProtectedRoute>
  }
/>
<Route
  path="/teacher/submission/:id"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <SubmissionDetails />
    </ProtectedRoute>
  }
/>
<Route
  path="/settings"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <Settings />
    </ProtectedRoute>
  }
/>
<Route 
  path="/admindashboard"
  element={
    <ProtectedRoute allowedRoles={["admin"]}> 
      <AdminDashboard />
    </ProtectedRoute> 
  } 
/>
<Route
  path="/adminteachers"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminTeachers />
    </ProtectedRoute>
  }
/>


<Route
  path="/admin-add-teacher"
  element={<AdminAddTeacher />}
/>


<Route
  path="/admin-teacher-profile"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminTeacherProfile />
    </ProtectedRoute>
  }
/>
<Route
  path="/admin-edit-teacher"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminEditTeacher />
    </ProtectedRoute>
  }
/>
<Route
  path="/adminstudents"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminStudents />
    </ProtectedRoute>
  }
/>
<Route
  path="/admin-profile"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminMyProfile />
    </ProtectedRoute>
  }
/>




<Route
  path="/admin-student-profile/:id"
  element={<AdminStudentProfile />}
/>
<Route
  path="/adminpayments"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminPayments />
    </ProtectedRoute>
  }
/>
<Route
  path="/payment-details"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <PaymentDetails />
    </ProtectedRoute>
  }
/>
<Route
  path="/adminquizzes"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminQuizzes />
    </ProtectedRoute>
  }
/>
<Route
  path="/admin-quiz-details"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminQuizDetails />
    </ProtectedRoute>
  }
/>
<Route
  path="/admin-create-quiz"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminCreateQuiz />
    </ProtectedRoute>
  }
/>
<Route
  path="/teacher-classes"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <TeacherClasses />
    </ProtectedRoute>
  }
/>
<Route
  path="/teacher/attendance"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <TeacherAttendanceList />
    </ProtectedRoute>
  }
/>
<Route
  path="/teacher/attendance/:sessionId"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <TeacherAttendance />
    </ProtectedRoute>
  }
/>
<Route
  path="/teacher-attendance-analytics"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <TeacherAttendanceAnalytics />
    </ProtectedRoute>
  }
/>
<Route
  path="/teacher-my-profile"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <TeacherMyProfile />
    </ProtectedRoute>
  }
/>
<Route
  path="/teacher-upload-recording"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <TeacherUploadRecording />
    </ProtectedRoute>
  }
/>
<Route
  path="/teacher-study-materials"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <TeacherStudyMaterials />
    </ProtectedRoute>
  }
/>
<Route
  path="/student-study-materials"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <StudentStudyMaterials />
    </ProtectedRoute>
  }
/>
<Route
  path="/student-requests"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <StudentRequests />
    </ProtectedRoute>
  }
/>
<Route
  path="/teacher-class-recordings"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <TeacherClassRecordings />
    </ProtectedRoute>
  }
/>
<Route
  path="/teacher-start-class"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <TeacherStartClass />
    </ProtectedRoute>
  }
/>
<Route
  path="/classrecordings"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <ClassRecordings />
    </ProtectedRoute>
  }
/>
<Route
  path="/course-recordings"
  element={
    <ProtectedRoute allowedRoles={["student"]}>
      <CourseRecordings />
    </ProtectedRoute>
  }
/>
<Route
  path="/admin-online-classes"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminOnlineClasses />
    </ProtectedRoute>
  }
/>
<Route
  path="/admin-recording-records"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminRecordingRecords />
    </ProtectedRoute>
  }
/>
<Route
  path="/admin-class-recordings"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminClassRecordings />
    </ProtectedRoute>
  }
/>
<Route
  path="/admin-upload-recording"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminUploadRecording />
    </ProtectedRoute>
  }
/>
<Route
  path="/admin-class-timetable"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminClassTimetable />
    </ProtectedRoute>
  }
/>
<Route
  path="/admin-attendance-details/:courseId"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminAttendanceDetails />
    </ProtectedRoute>
  }
/>
<Route
  path="/admin-attendance"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminAttendanceManagement />
    </ProtectedRoute>
  }
/>
<Route
  path="/admin-study-materials"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminStudyMaterials />
    </ProtectedRoute>
  }
/>
<Route
  path="/study-material-details/:id/:type"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <StudyMaterialDetails />
    </ProtectedRoute>
  }
/>
<Route
  path="/study-material-details"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <StudyMaterialDetails />
    </ProtectedRoute>
  }
/>
<Route
  path="/admin-delivery-tracking"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminDeliveryTracking />
    </ProtectedRoute>
  }
/>
<Route
  path="/delivery-details"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <DeliveryDetails />
    </ProtectedRoute>
  }
/>
{/* /admin-reports and its page were removed. It rendered hardcoded
    student-growth and attendance charts and a fake report list, with no
    payment filtering. "Payment Reports" now goes to /admin-payment-reports,
    which generates real per-teacher and institute-wide reports. */}
<Route
  path="/admin-payment-reports"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminPaymentReports />
    </ProtectedRoute>
  }
/>
<Route
  path="/admin-requests"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminRequests />
    </ProtectedRoute>
  }
/>
<Route
  path="/admin-settings"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminSettings />
    </ProtectedRoute>
  }
/>
{/* /admin-contact-info and its page were removed. The public Home page
    still reads its contact details from GET /api/contact-info, which is
    untouched — there is simply no admin screen for editing them now. */}

{/* Messages received from the Home page Contact Us form (read only). */}
<Route
  path="/admin-messages"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminMessages />
    </ProtectedRoute>
  }
/>

<Route
  path="/teacher-results"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <TeacherResults />
    </ProtectedRoute>
  }
/>

<Route
  path="/teacher-assessments"
  element={
    <ProtectedRoute allowedRoles={["teacher"]}>
      <TeacherAssessments />
    </ProtectedRoute>
  }
/>

<Route
  path="/admin-assessments"
  element={
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminAssessments />
    </ProtectedRoute>
  }
/>

<Route
  path="/teacher/create-course"
  element={<CreateCourse />}
/>


      </Routes>
    </BrowserRouter>
  );
}

export default App;