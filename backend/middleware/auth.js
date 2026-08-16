// No auth middleware existed anywhere in this codebase before this file —
// every existing route trusts whatever id is passed as a URL param, with
// no server-side identity check (confirmed across auth.js, payment.js,
// notificationRoutes.js, etc.). This does NOT touch or tighten any of
// that existing behavior. It exists solely to protect the three new
// dashboard endpoints, which need genuine "you can only see your own
// data" enforcement, not just a naming convention.
//
// Verifies the exact JWT already issued by POST /api/auth/login
// (routes/auth.js: jwt.sign({ id: user._id, role: user.role }, "secretkey"))
// and attaches { id, role } to req.user.
const jwt = require("jsonwebtoken");

const JWT_SECRET = "secretkey"; // matches the literal string routes/auth.js signs with

function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = { id: decoded.id, role: decoded.role };
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: "Invalid or expired token." });
  }
}

// Restricts access to one or more roles. Call after requireAuth.
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: "You do not have access to this resource." });
    }
    next();
  };
}

// A student/teacher may only ever fetch their own dashboard — compares
// the authenticated user's id (the User document id embedded in the
// token) against the named route param. Call after requireAuth.
function requireSelf(paramName) {
  return (req, res, next) => {
    if (!req.user || req.user.id !== req.params[paramName]) {
      return res.status(403).json({ success: false, message: "You can only access your own dashboard." });
    }
    next();
  };
}

// Best-effort identity attach — decodes the JWT if one is present and
// sets req.user, but (unlike requireAuth) NEVER rejects the request, even
// on a missing/invalid token. For routes that currently work without any
// auth (most of this codebase, per the note above) but should still
// PREFER the verified JWT identity over anything the client claims when a
// token happens to be present — e.g. a student route that used to trust
// ?studentId=... from the query string now trusts req.user.id instead
// whenever a real token is attached, closing an impersonation gap without
// hard-breaking any caller that doesn't send a token yet.
function attachUserIfPresent(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (token) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = { id: decoded.id, role: decoded.role };
    } catch (err) {
      // invalid/expired token — proceed unauthenticated, same as no token
    }
  }
  next();
}

// Forces a student's own id into a :studentId-style route param.
//
// Several student routes take the student's id in the URL and hand it
// straight to the controller, so changing it read someone else's results,
// attendance or marks — and made the payment gate check THAT student's
// payment instead of the caller's. Rather than rejecting (which would break
// the callers that still send no token, and teacher/admin lookups that
// legitimately pass another student's id), this rewrites the param to the
// authenticated student's own id whenever a student token is present.
// Tampering becomes a no-op instead of an error.
//
// Pair with attachUserIfPresent so req.user is populated when a token exists.
function pinStudentParam(paramName) {
  return (req, res, next) => {
    if (req.user?.role === "student" && req.params[paramName]) {
      req.params[paramName] = req.user.id;
    }
    next();
  };
}

module.exports = { requireAuth, requireRole, requireSelf, attachUserIfPresent, pinStudentParam };
