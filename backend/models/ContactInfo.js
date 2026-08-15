const mongoose = require("mongoose");

// The Contact Us details shown on the public Home page (phone numbers, email
// addresses, location). Deliberately separate from models/Contact.js, which
// stores messages VISITORS SEND through the contact form — that is inbound
// mail, this is the organisation's own published contact details.
//
// This is a singleton: exactly one document holds the current details, so
// the Home page reads it and an admin edits it in place. Defaults match what
// the Home page previously had hard-coded, so the very first read produces
// the same page the site already showed.
const contactInfoSchema = new mongoose.Schema(
  {
    // Arrays because the Home page already lists two phone numbers, and may
    // list more than one address line, without needing a schema change.
    phones: {
      type: [String],
      default: ["0112 820 095", "0112 820 096"],
    },

    emails: {
      type: [String],
      default: ["oguru@gmail.com"],
    },

    addressLines: {
      type: [String],
      default: ["Colombo, Sri Lanka"],
    },

    // The short blurb above the contact details on the Home page.
    intro: {
      type: String,
      default: "Have questions or need support? We're always happy to help.",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("ContactInfo", contactInfoSchema);
