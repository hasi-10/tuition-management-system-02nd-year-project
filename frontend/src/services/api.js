import axios from "axios";

// Where the backend lives. Defaults to the local dev server, so nothing
// changes for local development — but a deployed frontend can now point at
// the real backend by setting REACT_APP_API_URL at build time instead of
// having "http://localhost:5000" baked in (which resolves to the *viewer's*
// own machine, not the server, and is why Study Material downloads failed
// from any computer other than the one that ran the backend).
export const API_ORIGIN = (process.env.REACT_APP_API_URL || "http://localhost:5000").replace(/\/+$/, "");

const API = axios.create({
  baseURL: `${API_ORIGIN}/api`,
});

// Fetches a protected file route (Student Submission view/download) and
// hands the file to the browser. Kept here, once, because three different
// pages need it: these routes require a Bearer token, and a plain <a href>
// cannot attach one — so the request must go through this JWT-attaching
// axios instance and the resulting bytes handed over as a Blob.
//
// The backend streams the PDF itself (whether it came from Google Drive or,
// for a not-yet-migrated record, local disk), so there is exactly one
// response shape to handle here.
export async function openProtectedFile(api, path, { download = true, fileName } = {}) {
  const res = await api.get(path, { responseType: "blob" });

  const blobUrl = URL.createObjectURL(res.data);
  if (download) {
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = fileName || "file.pdf";
    document.body.appendChild(a);
    a.click();
    a.remove();
  } else {
    window.open(blobUrl, "_blank");
  }
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
}

// Attaches the JWT already stored at login (Login.js) to every request
// this shared instance makes. Existing routes never read this header
// (confirmed — none of them check auth today), so this changes nothing
// for them; it's what lets the new protected /api/dashboard/* endpoints
// actually be called from the frontend.
API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Monthly Payment Access Control (requireActivePayment, backend/middleware)
// returns a plain 403 with a "your payment has expired" message from any
// protected learning-resource route. Handled here, once, instead of in
// every page that calls one of those routes: on that specific 403, stash
// the message for the Payment page to show, then send the student there.
// Never fires for any other error (wrong password, 404, 500, etc.) — those
// still reach each call site's own .catch/try-catch completely unchanged.
function isPaymentExpiredError(error) {
  return (
    error?.response?.status === 403 &&
    typeof error.response?.data?.message === "string" &&
    /payment/i.test(error.response.data.message)
  );
}

function handlePaymentExpired(error) {
  // A call can opt out of the redirect with { skipPaymentRedirect: true }
  // in its axios config — e.g. the Student Dashboard's own Monthly
  // Payment Status widget deliberately fetches a gated endpoint just to
  // display "Expired" inline; auto-redirecting away from the dashboard
  // the instant that background fetch 403s would yank the student off
  // the page before they ever see that widget, which defeats the point.
  // Everywhere else (actually trying to join a class, watch a recording,
  // submit a quiz, open Results) keeps the full redirect, unchanged.
  if (
    isPaymentExpiredError(error) &&
    !error.config?.skipPaymentRedirect &&
    window.location.pathname !== "/payment"
  ) {
    sessionStorage.setItem("paymentAccessMessage", error.response.data.message);
    window.location.href = "/payment";
  }
  // Always re-reject — this only redirects, it never swallows the error,
  // so every existing .catch/try-catch keeps running exactly as before.
  return Promise.reject(error);
}

// Registered on both: some pages already use this shared `API` instance,
// others (StudentResult.js, MyTimetable.js, etc.) call the `axios` package
// directly with a full URL. axios.create() instances keep their own,
// separate interceptor chain, so both need the same handler to catch a
// payment-expired response no matter which one made the request.
API.interceptors.response.use((response) => response, handlePaymentExpired);
axios.interceptors.response.use((response) => response, handlePaymentExpired);

export default API;