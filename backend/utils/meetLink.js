// Simulated Google Meet link generator (per approved plan: no real Google
// Calendar/Meet API integration — that would require a Google Cloud project
// and per-teacher OAuth consent). Produces a realistic-looking
// meet.google.com/xxx-xxxx-xxx URL, matching the format Google actually
// uses, but it will not open a real joinable room.
const CHARS = "abcdefghijklmnopqrstuvwxyz";

const randomPart = (length) =>
  Array.from({ length }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join("");

function generateMeetLink() {
  return `https://meet.google.com/${randomPart(3)}-${randomPart(4)}-${randomPart(3)}`;
}

module.exports = { generateMeetLink };
