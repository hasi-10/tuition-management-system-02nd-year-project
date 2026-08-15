const ContactInfo = require("../models/ContactInfo");

// The Contact Us details are a single document. This resolves it, creating
// it from the schema defaults the first time — so a fresh database serves
// the same details the Home page previously had hard-coded, and there is no
// seeding step to remember.
const getOrCreate = async () => {
  const existing = await ContactInfo.findOne();
  if (existing) return existing;
  return ContactInfo.create({});
};

// Normalises one of the list fields. The admin form submits a textarea, so
// a value can arrive as a real array or as newline/comma separated text;
// blank lines are dropped so an empty row never renders on the Home page.
const toList = (value, fallback) => {
  if (value === undefined) return fallback;
  const raw = Array.isArray(value) ? value : String(value).split(/[\n,]/);
  return raw.map((v) => String(v).trim()).filter(Boolean);
};

// =================================
// GET CONTACT INFO — GET /api/contact-info
// PUBLIC: the Home page needs this without a login. Read-only, and the
// document holds nothing sensitive — only details meant to be published.
// =================================
const getContactInfo = async (req, res) => {
  try {
    const info = await getOrCreate();
    res.json({ success: true, data: info });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: "Unable to load the contact information." });
  }
};

// =================================
// UPDATE CONTACT INFO — PUT /api/contact-info
// ADMIN ONLY (enforced by requireAuth + requireRole on the route).
// Updates the single document in place rather than creating another, so
// the Home page always reads one authoritative record.
// =================================
const updateContactInfo = async (req, res) => {
  try {
    const info = await getOrCreate();
    const { phones, emails, addressLines, intro } = req.body;

    info.phones = toList(phones, info.phones);
    info.emails = toList(emails, info.emails);
    info.addressLines = toList(addressLines, info.addressLines);
    if (intro !== undefined) info.intro = String(intro);

    await info.save();

    res.json({ success: true, message: "Contact information updated", data: info });
  } catch (err) {
    console.log(err);
    res.status(500).json({ success: false, message: "Unable to update the contact information." });
  }
};

module.exports = { getContactInfo, updateContactInfo };
