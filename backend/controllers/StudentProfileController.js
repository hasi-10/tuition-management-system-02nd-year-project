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
  // StudentProfile has always had an `address` field and MaterialRequest
  // copies it into deliveryAddress when a printed copy is ordered — but it
  // was never in this list, so it could never be saved. Every profile
  // therefore had a blank address and every delivery record an empty
  // Delivery Address. Accepting it here is what makes that column real.
  address,
} = req.body;

    // Check whether the profile already exists
    let profile = await StudentProfile.findOne({ email });

    if (profile) {
      // Update existing profile
      profile.fullName = fullName;
      profile.phone = phone;
      profile.grade = grade;
      profile.classType = classType || null;
      // Only overwrite when the caller actually sent one. Assigning
      // unconditionally meant any save that omitted the field (a partial
      // form post) wiped the student's uploaded photo.
      if (profileImage !== undefined) profile.profileImage = profileImage;
      // Only overwrite when the caller actually sent one, so a form that
      // doesn't include the field can never blank an existing address.
      if (address !== undefined) profile.address = address;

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
  address: address || "",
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

// =================================
// UPDATE NOTIFICATION PREFERENCES — PUT /api/profile/notifications
// Body: { email, preferences: { ...flags } }
//
// Deliberately separate from saveProfile: that handler destructures a fixed
// list of profile fields and would silently drop anything else, and posting a
// partial profile through it risks blanking real data. This touches ONLY the
// notificationPreferences subdocument.
// =================================
// Kept in step with PREFERENCE_KEYS in utils/notificationPreferences.js —
// only settings that actually control a notification are writable.
const { PREFERENCE_KEYS: ALLOWED_PREFERENCES } = require("../utils/notificationPreferences");

const updateNotificationPreferences = async (req, res) => {
  try {
    const { email, preferences } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: "email is required." });
    }

    // Whitelisted so an unexpected key in the request body can never write a
    // stray field onto the profile. Anything absent keeps its current value.
    const $set = {};
    ALLOWED_PREFERENCES.forEach((key) => {
      if (preferences && preferences[key] !== undefined) {
        $set[`notificationPreferences.${key}`] = Boolean(preferences[key]);
      }
    });

    // A targeted $set rather than doc.save() on purpose. save() revalidates
    // the WHOLE document, and some existing StudentProfile records predate
    // the required `userId` field — so saving them fails with a validation
    // error that has nothing to do with notification settings. This updates
    // only the preference paths and leaves every other field untouched.
    const profile = await StudentProfile.findOneAndUpdate(
      { email },
      { $set },
      { new: true }
    );

    if (!profile) {
      return res.status(404).json({ success: false, message: "Student profile not found." });
    }

    res.json({
      success: true,
      message: "Notification settings saved successfully.",
      data: profile.notificationPreferences,
    });
  } catch (err) {
    console.log(err);
    res.status(500).json({
      success: false,
      message: "Could not save your notification settings. Please try again.",
    });
  }
};

module.exports = {
  updateNotificationPreferences,
  saveProfile,
  getProfile,
};