/**
 * One-time setup helper: authorizes this app against the Google account
 * that will OWN the uploaded Study Material / Student Submission PDFs, and
 * prints the refresh token to paste into backend/.env.
 *
 * Run it once, on your own machine. The resulting refresh token is what
 * lets the deployed backend upload to Drive forever after, with no browser
 * and no key file on the server.
 *
 * BEFORE RUNNING — in Google Cloud Console:
 *   1. Enable the "Google Drive API" for your project.
 *   2. APIs & Services -> Credentials -> your OAuth 2.0 Client ID ->
 *      add this Authorized redirect URI:
 *          http://localhost:5555/oauth2callback
 *
 * USAGE (from the backend/ folder):
 *   node scripts/getDriveRefreshToken.js
 *
 * Then open the printed URL, sign in as the account that should own the
 * files, and approve. The token is printed back here in the terminal.
 *
 * SECURITY: the refresh token is a long-lived credential. Treat it exactly
 * like a password — it goes in backend/.env (git-ignored) and is never
 * sent to the frontend.
 */

const http = require("http");
const { URL } = require("url");
require("dotenv").config();

const { google } = require("googleapis");
const { DRIVE_SCOPE } = require("../services/googleDriveService");

const REDIRECT_URI = process.env.GOOGLE_DRIVE_REDIRECT_URI || "http://localhost:5555/oauth2callback";
const PORT = Number(new URL(REDIRECT_URI).port) || 5555;

// Opens a URL in the user's default browser. Cross-platform, and failures
// are swallowed on purpose — this is a convenience, and the URL is always
// printed to the terminal as well.
function openInBrowser(url) {
  const { spawn } = require("child_process");
  try {
    if (process.platform === "win32") {
      // "start" is a cmd builtin; the empty "" is the window title, which
      // start requires before a quoted URL.
      spawn("cmd", ["/c", "start", "", url], { detached: true, stdio: "ignore" }).unref();
    } else if (process.platform === "darwin") {
      spawn("open", [url], { detached: true, stdio: "ignore" }).unref();
    } else {
      spawn("xdg-open", [url], { detached: true, stdio: "ignore" }).unref();
    }
  } catch {
    // Ignore — the user can open the printed URL manually.
  }
}

function main() {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = process.env;

  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    console.error("GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET must be set in backend/.env first.");
    process.exit(1);
  }

  const oauth2Client = new google.auth.OAuth2(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, REDIRECT_URI);

  // Built by the official googleapis OAuth2 client — never hand-assembled.
  // access_type "offline" + prompt "consent" together guarantee a refresh
  // token is issued even if this account has authorized the app before —
  // the same reasoning as config/googleAuth.js's getAuthUrl().
  // response_type is stated explicitly: generateAuthUrl already defaults it
  // to "code", but naming it here makes the contract obvious and means the
  // parameter cannot go missing if that default ever changes.
  const authUrl = oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    response_type: "code",
    scope: [DRIVE_SCOPE],
  });

  // The generated URL is ~300 characters. Terminals wrap it across several
  // visual lines, and selecting one of those lines copies only a FRAGMENT —
  // which Google rejects with "Required parameter is missing: response_type"
  // (response_type sits after the long scope value, so it is among the first
  // parameters lost to truncation). To make that failure impossible, the URL
  // is never meant to be copied by hand: this server also serves a landing
  // page at the site root with the link as a single click, and the browser
  // is opened there automatically below.
  const landingUrl = `http://localhost:${PORT}/`;

  const server = http.createServer(async (req, res) => {
    // Landing page — a short, unwrappable URL the user can always reach.
    if (req.url === "/" || req.url.startsWith("/?")) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end(
        `<!doctype html><html><head><meta charset="utf-8"><title>Connect Google Drive</title></head>
         <body style="font-family:system-ui,sans-serif;max-width:640px;margin:60px auto;padding:0 20px;line-height:1.6">
           <h2>Connect Google Drive</h2>
           <p>Sign in as the Google account that should <strong>own the uploaded PDFs</strong>
              for Study Materials and Student Submissions.</p>
           <p style="margin:28px 0">
             <a href="${authUrl}" style="background:#1a73e8;color:#fff;padding:12px 22px;
                border-radius:6px;text-decoration:none;display:inline-block">Sign in with Google</a>
           </p>
           <p style="color:#666;font-size:14px">You may see an &ldquo;unverified app&rdquo; warning
              because this is your own OAuth client &mdash; choose <em>Advanced</em> &rarr;
              <em>Go to (app)</em> to continue.</p>
         </body></html>`
      );
      return;
    }

    if (!req.url.startsWith("/oauth2callback")) {
      res.writeHead(404).end("Not found");
      return;
    }

    const code = new URL(req.url, REDIRECT_URI).searchParams.get("code");
    if (!code) {
      res.writeHead(400, { "Content-Type": "text/plain" }).end("No authorization code received.");
      return;
    }

    try {
      const { tokens } = await oauth2Client.getToken(code);

      res
        .writeHead(200, { "Content-Type": "text/html" })
        .end("<h2>Done.</h2><p>You can close this tab and return to the terminal.</p>");

      if (!tokens.refresh_token) {
        console.log("\nGoogle did not return a refresh token.");
        console.log("Revoke this app at https://myaccount.google.com/permissions and run this script again.");
      } else {
        console.log("\n==========================================================");
        console.log("Add this line to backend/.env:\n");
        console.log(`GOOGLE_DRIVE_REFRESH_TOKEN=${tokens.refresh_token}`);
        console.log("\n==========================================================");
        console.log("Keep it secret. backend/.env is git-ignored — never commit it.");
      }
    } catch (err) {
      res.writeHead(500, { "Content-Type": "text/plain" }).end("Token exchange failed — see the terminal.");
      console.error("\nToken exchange failed:", err.message);
    } finally {
      shutdown();
    }
  });

  // Closing the server is what lets this process exit — a listening server
  // keeps Node's event loop alive on its own. Every exit path below routes
  // through here so the port can never be left held by an abandoned run.
  let closed = false;
  let idleTimer;
  function shutdown(code = 0) {
    if (closed) return;
    closed = true;
    if (idleTimer) clearTimeout(idleTimer);
    server.close(() => process.exit(code));
    // Belt and braces: if a half-open keep-alive connection stops close()
    // from completing, don't hang on to the port forever.
    setTimeout(() => process.exit(code), 2000).unref();
  }

  // Consent is often abandoned (tab closed, "unverified app" warning backed
  // out of, wrong account). Without this the process would sit listening
  // indefinitely and the NEXT run would fail with EADDRINUSE against it.
  const IDLE_TIMEOUT_MS = 5 * 60 * 1000;
  idleTimer = setTimeout(() => {
    console.log(`\nNo response within ${IDLE_TIMEOUT_MS / 60000} minutes — shutting down and releasing port ${PORT}.`);
    console.log("Run the script again when you're ready to complete the sign-in.");
    shutdown(1);
  }, IDLE_TIMEOUT_MS);

  // Ctrl+C should release the port too, rather than orphaning this process.
  process.on("SIGINT", () => {
    console.log("\nCancelled — releasing port " + PORT + ".");
    shutdown(1);
  });

  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.error(`\nPort ${PORT} is already in use.`);
      console.error("\nThe usual cause is an earlier run of THIS script that never finished:");
      console.error("it keeps listening until the Google sign-in completes, so an abandoned");
      console.error("attempt holds the port open. Find and stop it, then re-run:\n");
      console.error(`  PowerShell:  Get-NetTCPConnection -LocalPort ${PORT} | Select-Object OwningProcess`);
      console.error("               Stop-Process -Id <PID> -Force\n");
      console.error("Alternatively, point this script at a different free port by setting");
      console.error("GOOGLE_DRIVE_REDIRECT_URI in backend/.env — but that port must also be");
      console.error("registered as an Authorized redirect URI on your Google OAuth client.");
      process.exit(1);
    }
    console.error("\nLocal server error:", err.message);
    process.exit(1);
  });

  server.listen(PORT, () => {
    console.log(`\nListening on ${REDIRECT_URI}`);
    console.log("\n----------------------------------------------------------");
    console.log("  Open this page in your browser:\n");
    console.log(`      ${landingUrl}`);
    console.log("\n  Then click \"Sign in with Google\" and sign in as the");
    console.log("  account that should own the uploaded PDFs.");
    console.log("----------------------------------------------------------");
    console.log("\n(Attempting to open it for you automatically...)\n");

    // Best-effort convenience only — if it fails, the short landing URL
    // printed above still works. Deliberately NOT opening the long Google
    // URL directly: the whole point is that nothing long has to be copied.
    openInBrowser(landingUrl);
  });
}

main();
