const StudentProfile = require("../models/StudentProfile");
const User = require("../models/User");

// Create or Update Profile
const saveProfile = async (req, res) => {
  try {
const {
  fullName,
  email,
  phone,
  grade,
  classType,
  profileImage,
} = req.body;

    // Check whether the profile already exists
    let profile = await StudentProfile.findOne({ email });

    if (profile) {
      // Update existing profile
      profile.fullName = fullName;
      profile.phone = phone;
      profile.grade = grade;
      profile.classType = classType || null;
      profile.profileImage = profileImage;

      await profile.save();

      return res.status(200).json({
        success: true,
        message: "Profile updated successfully",
        data: profile,
      });
    }

    // Create new profile
// Find the logged-in user using email
const user = await User.findOne({ email });

if (!user) {
  return res.status(404).json({
    success: false,
    message: "User not found",
  });
}

// Create new profile
profile = new StudentProfile({
  userId: user._id,
  fullName,
  email,
  phone,
  grade,
  classType: classType || null,
  profileImage,
});

await profile.save();

    res.status(201).json({
      success: true,
      message: "Profile created successfully",
      data: profile,
    });
  } catch (error) {
    console.log("==================================");
    console.log("PROFILE ERROR");
    console.log(error);
    console.log(error.message);

    if (error.errors) {
      console.log(error.errors);
    }

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get Profile by Email
const getProfile = async (req, res) => {
  try {
    console.log("EMAIL:", req.params.email);

    const user = await User.findOne({
      email: req.params.email,
    });

    console.log("USER:", user);

    const profile = await StudentProfile.findOne({
      email: req.params.email,
    });

    console.log("PROFILE:", profile);

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "Profile not found",
      });
    }

    res.status(200).json({
      success: true,
      data: {
        ...profile.toObject(),
        userId: user ? user._id : null,
      },
    });

  } catch (error) {
    console.log(error);

    res.status(500).json({
      success: false,
      message: "Server Error",
    });
  }
};

module.exports = {
  saveProfile,
  getProfile,
};