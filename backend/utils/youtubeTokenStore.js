// In-memory, single-connection token cache for the YouTube integration.
// Deliberately not MongoDB yet, matching Phase 3 Part 1's "log tokens to
// console, no persistence" scope — this resets on server restart and only
// ever holds one connected YouTube account at a time. Persisting real
// per-teacher tokens is a later phase; this just bridges the OAuth
// callback and the upload endpoint within a running server process.
let tokens = null;

// Tracks the last authorization `code` that was actually exchanged with
// Google. Authorization codes are single-use — if the OAuth callback route
// ever gets hit a second time with the same code (browser refresh/back-
// forward-cache replaying the landing URL, a dropped connection causing an
// automatic retry, etc.), calling getToken(code) again always throws
// invalid_grant. Recording the code here lets the callback recognize a
// replay and skip re-exchanging it instead of crashing.
let lastExchangedCode = null;

function setYoutubeTokens(t) {
  tokens = t;
}

function getYoutubeTokens() {
  return tokens;
}

function isYoutubeConnected() {
  return !!(tokens && tokens.refreshToken);
}

function wasCodeAlreadyExchanged(code) {
  return !!code && code === lastExchangedCode;
}

function markCodeExchanged(code) {
  lastExchangedCode = code;
}

module.exports = {
  setYoutubeTokens,
  getYoutubeTokens,
  isYoutubeConnected,
  wasCodeAlreadyExchanged,
  markCodeExchanged,
};
