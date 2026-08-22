import React from "react";
import API from "../services/api";
import { paymentSlipApiPath, isPdfFile } from "../utils/fileUrls";

// Shared bank-deposit slip viewer — thumbnail + full-screen popup.
//
// Lives in one place because three surfaces show the same slip: the Admin
// Payments details panel, the Admin Payment Details page, and the Teacher
// Payment details modal. They had drifted apart (and the teacher side showed
// no slip at all), so the behaviour is defined once here.
//
// Handles the kinds of stored slip that actually exist in the data:
//   * an image  -> <img>, clickable
//   * a PDF     -> embedded viewer, ALSO clickable (see below)
//   * a file that is no longer on disk -> a plain explanatory message
//
// HOW THE SLIP IS FETCHED — and why it is not simply a URL
// A bank deposit slip is a financial document. It used to load straight from
// the public /uploads/<filename> static path, so anyone who knew or guessed a
// filename could read someone's slip with no login at all.
//
// It now comes from GET /api/files/payment-slip/:id, which requires a JWT and
// admin-or-teacher role. An <img src> cannot carry an Authorization header, so
// the bytes are fetched with the shared API instance (whose interceptor attaches
// the token) and the resulting Blob is displayed through a temporary object URL.
// No part of a slip is reachable without being authorized.
//
// THE PDF CLICK PROBLEM
// A PDF preview has to be an <iframe>/<object>, and those swallow every
// mouse event: the embedded PDF viewer consumes the click, so an onClick on
// the element (or any ancestor) never fires and the popup could not be
// opened at all. The fix is `pointer-events: none` on the embed plus a
// transparent overlay button above it — the preview still renders, but the
// click lands on something React can hear.

export const isPdfSlip = isPdfFile;

// Revoking an object URL kills any tab already showing it, and "Open original"
// hands this exact URL to a new tab. So revocation is deferred rather than
// immediate — the same 60s grace period openProtectedFile() in services/api.js
// already uses for the files it opens.
const REVOKE_GRACE_MS = 60000;

/**
 * Fetches a payment's bank slip through the authenticated endpoint and exposes
 * it as a temporary object URL.
 *
 * @param paymentId the Payment record's _id
 * @param enabled   skip the request entirely when false — the popup is closed,
 *                  or the payment has no slip filename recorded at all
 * @returns { url, mimeType, loading, missing, denied }
 *   missing -> 404: the record names a file that is no longer on the server
 *   denied  -> 401/403: not authorized. Surfaced explicitly so an authorization
 *              problem can never be mistaken for a broken or missing file.
 */
export function usePaymentSlipBlob(paymentId, { enabled = true } = {}) {
  const [state, setState] = React.useState({
    url: "", mimeType: "", loading: false, missing: false, denied: false,
  });

  React.useEffect(() => {
    if (!enabled || !paymentId) {
      setState({ url: "", mimeType: "", loading: false, missing: false, denied: false });
      return undefined;
    }

    let cancelled = false;
    let objectUrl = "";
    setState({ url: "", mimeType: "", loading: true, missing: false, denied: false });

    API.get(paymentSlipApiPath(paymentId), { responseType: "blob" })
      .then((res) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(res.data);
        setState({
          url: objectUrl,
          mimeType: res.data?.type || "",
          loading: false, missing: false, denied: false,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        // responseType "blob" makes the error body a Blob too, so only the
        // status is read here — it is all the UI needs to tell the cases apart.
        const status = err?.response?.status;
        setState({
          url: "", mimeType: "", loading: false,
          missing: status === 404,
          denied: status === 401 || status === 403,
        });
      });

    return () => {
      cancelled = true;
      if (objectUrl) setTimeout(() => URL.revokeObjectURL(objectUrl), REVOKE_GRACE_MS);
    };
  }, [paymentId, enabled]);

  return state;
}

/** Shared frame for the non-image states, so they look identical everywhere. */
function SlipNotice({ border, muted, children }) {
  return (
    <div className="rounded-3 p-4 text-center" style={{ border, color: muted, fontSize: "12.5px" }}>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------- thumbnail
export function BankSlipThumbnail({
  paymentId,            // which payment's slip to fetch, over the authed route
  slipImage,            // stored filename: PDF detection + the "gone" message
  fallbackSrc = null,   // kept for call-site compatibility; see below
  missing = false,      // parent's "the file 404'd" state
  onMissing = () => {},
  onOpen,
  height = 260,
  border = "1px solid rgba(0,0,0,0.1)",
  muted = "#6c757d",
}) {
  // No filename recorded means nothing was ever uploaded — skip the request.
  const slip = usePaymentSlipBlob(paymentId, { enabled: !!slipImage });

  // Held in a ref because call sites pass an inline arrow, whose identity
  // changes on every render — depending on it directly would loop forever.
  const onMissingRef = React.useRef(onMissing);
  onMissingRef.current = onMissing;
  React.useEffect(() => {
    if (slip.missing) onMissingRef.current();
  }, [slip.missing]);

  const pdf = isPdfSlip(slipImage) || /pdf/i.test(slip.mimeType);
  const gone = missing || slip.missing;

  // fallbackSrc used to be a bundled placeholder image shown in place of a
  // slip. It is intentionally NOT rendered as an image any more: a decorative
  // stand-in for a financial document reads as "here is the slip" when there
  // is none. The explicit message below says what is actually true.
  if (!slipImage) {
    return (
      <SlipNotice border={border} muted={muted}>
        No bank slip was uploaded with this payment.
      </SlipNotice>
    );
  }

  if (gone) {
    return (
      <SlipNotice border={border} muted={muted}>
        Slip file not available — <code>{slipImage}</code> is no longer on the server.
      </SlipNotice>
    );
  }

  if (slip.denied) {
    return (
      <SlipNotice border={border} muted={muted}>
        You are not authorized to view this bank slip.
      </SlipNotice>
    );
  }

  if (slip.loading || !slip.url) {
    return (
      <SlipNotice border={border} muted={muted}>
        Loading bank slip…
      </SlipNotice>
    );
  }

  if (pdf) {
    return (
      <div className="position-relative rounded-3 overflow-hidden" style={{ border, height }}>
        {/* pointer-events:none so the embedded PDF viewer cannot eat the click */}
        <iframe
          src={`${slip.url}#toolbar=0&navpanes=0`}
          title="Bank slip preview"
          style={{ width: "100%", height: "100%", border: "none", pointerEvents: "none" }}
        />
        <button
          type="button"
          onClick={onOpen}
          title="Click to view full screen"
          aria-label="View bank slip full screen"
          className="position-absolute top-0 start-0 w-100 h-100 border-0 d-flex align-items-end justify-content-center pb-2"
          style={{ background: "transparent", cursor: "zoom-in" }}
        >
          <span
            className="rounded-pill px-3 py-1 fw-bold"
            style={{ background: "rgba(0,24,69,0.82)", color: "#fff", fontSize: 11 }}
          >
            Click to view full screen
          </span>
        </button>
      </div>
    );
  }

  return (
    <img
      src={slip.url}
      alt="Bank slip"
      className="img-fluid rounded-3 object-fit-contain"
      title="Click to view full screen"
      onClick={onOpen}
      style={{ maxHeight: height, width: "100%", border, cursor: "zoom-in" }}
    />
  );
}

// -------------------------------------------------------------------- popup
// A Bootstrap modal-xl. The image is bounded (max-height 82vh, width/height
// auto) rather than sized, so the browser scales it by its own proportions
// and it can never be stretched. A PDF gets the same frame at full width,
// since a document viewer has no intrinsic aspect ratio to protect.
export function BankSlipModal({ paymentId, slipImage, fallbackSrc = null, open, onClose, darkMode = false }) {
  // Only fetch while actually open. This component stays mounted and returns
  // null when closed, so an ungated request would fire for every payment the
  // user merely looked at.
  const slip = usePaymentSlipBlob(paymentId, { enabled: !!open && !!slipImage });

  // Escape closes.
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const pdf = isPdfSlip(slipImage) || /pdf/i.test(slip.mimeType);

  let body;
  if (!slipImage) {
    body = <div className="p-5 text-center">No bank slip was uploaded with this payment.</div>;
  } else if (slip.denied) {
    body = <div className="p-5 text-center">You are not authorized to view this bank slip.</div>;
  } else if (slip.missing) {
    body = (
      <div className="p-5 text-center">
        Slip file not available — <code>{slipImage}</code> is no longer on the server.
      </div>
    );
  } else if (slip.loading || !slip.url) {
    body = <div className="p-5 text-center">Loading bank slip…</div>;
  } else if (pdf) {
    body = (
      <iframe
        src={slip.url}
        title="Bank slip full size"
        style={{ width: "100%", height: "82vh", border: "none", background: "#fff" }}
      />
    );
  } else {
    body = (
      <img
        src={slip.url}
        alt="Bank slip full size"
        className="img-fluid object-fit-contain rounded-3"
        style={{ maxHeight: "82vh", width: "auto", height: "auto", background: "#ffffff" }}
      />
    );
  }

  return (
    <div
      className="modal fade show d-block"
      tabIndex="-1"
      role="dialog"
      aria-modal="true"
      aria-label="Bank deposit slip"
      // mousedown, not click: releasing outside after a drag that started on
      // the image must not close the popup.
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
      style={{ background: "rgba(0,24,69,0.88)", zIndex: 2000 }}
    >
      <div className="modal-dialog modal-xl modal-dialog-centered" style={{ maxWidth: "min(1280px, 96vw)" }}>
        <div
          className="modal-content"
          style={{ background: darkMode ? "#3a4047" : "#ffffff", color: darkMode ? "#ffffff" : "#000000" }}
        >
          <div className="modal-header py-3">
            <h5 className="modal-title fw-bold" style={{ fontSize: 16 }}>
              Bank Deposit Slip
            </h5>
            <button
              type="button"
              className={`btn-close${darkMode ? " btn-close-white" : ""}`}
              aria-label="Close"
              title="Close (Esc)"
              onClick={onClose}
            />
          </div>

          <div
            className="modal-body d-flex align-items-center justify-content-center p-2"
            style={{ background: darkMode ? "#20242a" : "#f1f4f9" }}
          >
            {body}
          </div>

          <div className="modal-footer py-2">
            {/* Opening the file in a new tab is a deliberate opt-in for a PDF
                the admin wants to zoom in their own viewer — the popup itself
                never navigates or opens a tab on its own. This hands over the
                same AUTHENTICATED blob, not a public URL, so the slip stays
                protected; revocation is deferred so the new tab keeps working. */}
            {slip.url && (
              <a
                href={slip.url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline-secondary rounded-pill fw-bold px-4"
                style={{ fontSize: 13 }}
              >
                Open original
              </a>
            )}
            <button
              type="button"
              className="btn btn-secondary rounded-pill fw-bold px-4"
              style={{ fontSize: 13 }}
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
