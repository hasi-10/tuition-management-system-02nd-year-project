import React, { useEffect, useState } from "react";
import { Bell } from "react-bootstrap-icons";
import API from "../../services/api";

import TeacherProfileDropdown from "./TeacherProfileDropdown";

function TeacherTopNavbar({
  title = "Welcome back",
  subtitle = "",
}) {

  const [teacher, setTeacher] = useState({
    name: "Teacher",
    profileImage: "",
  });

  useEffect(() => {

    const userId = localStorage.getItem("userId");

    if (!userId) return;

    API.get(`/teachers/user/${userId}`)
      .then((res) => {
        setTeacher(res.data);
      })
      .catch((err) => {
        console.log(err);
      });

  }, []);

  return (
    <div className="bg-white shadow-sm px-5 py-3 d-flex justify-content-between align-items-center">

      <div>
<h2 className="fw-bold mb-0">
  {title}
  {title === "Welcome back" && teacher.name
    ? `, ${teacher.name}`
    : ""}
</h2>

        <small className="text-muted">
          {subtitle}
        </small>
      </div>

      <div className="d-flex align-items-center">

        <Bell
          size={22}
          className="me-4"
        />

        <TeacherProfileDropdown
          fullName={teacher.name}
          profileImage={teacher.profileImage}
        />

      </div>

    </div>
  );
}

export default TeacherTopNavbar;