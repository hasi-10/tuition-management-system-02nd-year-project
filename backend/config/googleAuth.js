// Reusable Google OAuth2 configuration. Every function here deals only
// with authentication (building clients, exchanging codes for tokens) —
// no Calendar-specific logic lives in this file. See
// backend/services/googleCalendarService.js for Calendar operations.
const { OAuth2Client } = require("google-auth-library");
const { google } = require("googleapis");

// Calendar events + Meet conferencing require this scope. userinfo.email/
// userinfo.profile are required too — without them the access token has
// no permission to call oauth2/v2/userinfo at all (getGoogleAccountEmail
// would 401 regardless of how correctly it's called, since the token
// itself was never authorized for identity info).
// The scope that actually authorises creating a Calendar event with a real
// Google Meet conference attached (events.insert + conferenceData). Without
// it Google rejects the insert with "Request had insufficient authentication
// scopes" — which is exactly what a token granted before this scope was
// requested produces, because Google fixes a refresh token's scopes at
// consent time and never widens them afterwards.
const CALENDAR_EVENTS_SCOPE = "https://www.googleapis.com/auth/calendar.events";

const GOOGLE_CALENDAR_SCOPES = [
  CALENDAR_EVENTS_SCOPE,
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/userinfo.profile",
];

// True only when the account really granted Calendar access. Google returns
// the granted scopes as a space-separated string on the token response; the
// broader "calendar" scope implies "calendar.events", so both are accepted.
// This is what stops a half-authorised account being stored as "connected"
// and then failing later, at class-creation time, with a scope error.
function hasCalendarScope(grantedScope) {
  const granted = String(grantedScope || "").split(/\s+/).filter(Boolean);
  return (
    granted.includes(CALENDAR_EVENTS_SCOPE) ||
    granted.includes("https://www.googleapis.com/auth/calendar")
  );
}

// Builds a fresh, unauthenticated OAuth2 client from the app's registered
// credentials. Call this whenever a new client is needed — it holds no
// per-user state on its own.
function createOAuth2Client() {
  return new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

// Builds the URL to send a user to for consent. `state` is round-tripped
// back on the redirect (e.g. use it to carry a teacher/user id).
// access_type: "offline" + prompt: "consent" together guarantee a refresh
// token is issued, even for a user who has consented before.
function getAuthUrl(state) {

  console.log("=================================");
  console.log("GOOGLE_CLIENT_ID:", process.env.GOOGLE_CLIENT_ID);
  console.log("GOOGLE_REDIRECT_URI:", process.env.GOOGLE_REDIRECT_URI);
  console.log("=================================");

  const oauth2Client = createOAuth2Client();

  return oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: GOOGLE_CALENDAR_SCOPES,
    state,
  });
}

// Exchanges a one-time authorization code (from the OAuth redirect) for
// real tokens. `refreshToken` is what should be persisted — access tokens
// are short-lived and are re-minted from the refresh token on demand.
async function getTokensFromCode(code) {
  const oauth2Client = createOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);

  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiryDate: tokens.expiry_date,
    // The scopes Google actually granted — which can be fewer than the ones
    // requested, if the user unticked a permission on the consent screen.
    // The caller must check this before treating the account as connected.
    scope: tokens.scope || "",
    raw: tokens,
  };
}

// Returns an OAuth2 client pre-loaded with a stored refresh token, ready
// to authorize any Google API call (a fresh access token is minted
// automatically from the refresh token as needed).
function getAuthorizedClient(refreshToken) {
  const oauth2Client = createOAuth2Client();
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  return oauth2Client;
}

// Convenience lookup — the connected Google account's own email address,
// useful for showing "Connected as ..." in a UI. Uses googleapis' oauth2
// helper (built on the same OAuth2Client) rather than a hand-rolled
// request — this is Google's documented way to call the userinfo
// endpoint and avoids re-implementing header/auth plumbing by hand.
//
// Call this right after exchanging the code (getTokensFromCode) with the
// access token it just returned — NOT with getAuthorizedClient(refreshToken)
// alone, which only sets refresh_token and has no access_token to send,
// causing a 401 "missing required authentication credential" on the
// userinfo call. Passing the access token we already have avoids needing
// any refresh round-trip at all for this one-time lookup.
//
// expiryDate matters here, not just accessToken: without it, the client
// can't tell the access token is still fresh and may proactively try to
// refresh it anyway before the request — reintroducing the same failure
// mode this fix is for. Passing the real expiry_date (or a safe ~1hr
// fallback) makes the client trust and use the access token immediately,
// with no refresh attempt.
async function getGoogleAccountEmail({ accessToken, refreshToken, expiryDate }) {
  const oauth2Client = createOAuth2Client();
  oauth2Client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
    expiry_date: expiryDate || Date.now() + 3600 * 1000,
  });

  const oauth2 = google.oauth2({ auth: oauth2Client, version: "v2" });
  const { data } = await oauth2.userinfo.get();
  return data.email || "";
}

module.exports = {
  GOOGLE_CALENDAR_SCOPES,
  CALENDAR_EVENTS_SCOPE,
  hasCalendarScope,
  createOAuth2Client,
  getAuthUrl,
  getTokensFromCode,
  getAuthorizedClient,
  getGoogleAccountEmail,
};
