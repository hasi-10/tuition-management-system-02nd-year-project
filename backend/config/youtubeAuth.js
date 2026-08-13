// Reusable Google OAuth2 configuration for YouTube uploads. Deliberately
// separate from config/googleAuth.js (Calendar/Meet) — different Google
// Cloud scope, different redirect URI, different token lifecycle — even
// though today both happen to share the same OAuth client credentials.
const { OAuth2Client } = require("google-auth-library");

// Only the scope needed to upload videos on the connected channel's behalf.
const YOUTUBE_SCOPES = ["https://www.googleapis.com/auth/youtube.upload"];

// Builds a fresh, unauthenticated OAuth2 client from the app's registered
// YouTube credentials. Call this whenever a new client is needed — it
// holds no per-user state on its own.
function createYoutubeOAuth2Client() {
  return new OAuth2Client(
    process.env.YOUTUBE_CLIENT_ID,
    process.env.YOUTUBE_CLIENT_SECRET,
    process.env.YOUTUBE_REDIRECT_URI
  );
}

// Builds the URL to send a teacher to for YouTube consent. access_type:
// "offline" + prompt: "consent" together guarantee a refresh token is
// issued, even for a teacher who has consented before.
function getYoutubeAuthUrl(state) {
  const oauth2Client = createYoutubeOAuth2Client();

  return oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: YOUTUBE_SCOPES,
    state,
  });
}

// Exchanges a one-time authorization code (from the OAuth redirect) for
// real tokens.
async function getYoutubeTokensFromCode(code) {
  const oauth2Client = createYoutubeOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);

  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiryDate: tokens.expiry_date,
    raw: tokens,
  };
}

// Returns an OAuth2 client pre-loaded with a stored refresh token, ready
// to authorize a YouTube Data API call (a fresh access token is minted
// automatically from the refresh token as needed).
function getAuthorizedYoutubeClient(refreshToken) {
  const oauth2Client = createYoutubeOAuth2Client();
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  return oauth2Client;
}

module.exports = {
  YOUTUBE_SCOPES,
  createYoutubeOAuth2Client,
  getYoutubeAuthUrl,
  getYoutubeTokensFromCode,
  getAuthorizedYoutubeClient,
};
