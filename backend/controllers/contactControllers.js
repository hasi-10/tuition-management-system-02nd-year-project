const Contact = require("../models/Contact");

const createContact = async (req, res) => {
  console.log("========== CONTACT HIT ==========");
  console.log(req.body);

  try {
    const {
      address,
      email,
      name,
      subject,
      teacherName,
      telephone,
      message,
    } = req.body;

    const newContact = new Contact({
      address,
      email,
      name,
      subject,
      teacherName,
      telephone,
      message,
    });

    await newContact.save();

    res.status(201).json({
      success: true,
      message: "Message sent successfully!",
      data: newContact,
    });
  } catch (error) {
    console.log(error);

    res.status(500).json({
      success: false,
      message: "Failed to send message",
    });
  }
};

// =================================
// LIST CONTACT MESSAGES — GET /api/contact  (admin only)
//
// Read-only on purpose. Admin RECEIVES messages here; there is deliberately
// no reply/send endpoint, so nothing in this module can email a visitor back.
// Newest first, since the whole point is seeing what just came in.
// =================================
const getContacts = async (req, res) => {
  try {
    const messages = await Contact.find().sort({ createdAt: -1 }).lean();

    res.json({
      success: true,
      count: messages.length,
      data: messages,
    });
  } catch (error) {
    console.log(error);

    res.status(500).json({
      success: false,
      message: "Failed to load messages",
    });
  }
};

// =================================
// DELETE A CONTACT MESSAGE — DELETE /api/contact/:id  (admin only)
//
// Inbox housekeeping, not a reply: it removes a message the admin has dealt
// with. Nothing is sent to the visitor, and no other record is touched —
// Contact documents are standalone and nothing references them.
// =================================
const deleteContact = async (req, res) => {
  try {
    const removed = await Contact.findByIdAndDelete(req.params.id);

    if (!removed) {
      return res.status(404).json({
        success: false,
        message: "That message no longer exists.",
      });
    }

    res.json({
      success: true,
      message: "Message deleted.",
      data: { _id: removed._id },
    });
  } catch (error) {
    console.log(error);

    res.status(500).json({
      success: false,
      message: "Failed to delete the message",
    });
  }
};

module.exports = { createContact, getContacts, deleteContact };