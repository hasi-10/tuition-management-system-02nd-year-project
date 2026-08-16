import React from "react";
import { API_ORIGIN } from "../services/api";

// Shared bank-deposit slip viewer — thumbnail + full-screen popup.
//
// Lives in one place because three surfaces show the same slip: the Admin
// Payments details panel, the Admin Payment Details page, and the Teacher
// Payment details modal. They had drifted apart (and the teacher side showed
// no slip at all), so the behaviour is defined once here.
//
// Handles the three kinds of stored slip that actually exist in the data:
//   * an image  -> <img>, clickable
//   * a PDF     -> embedded viewer, ALSO clickable (see below)
//   * a file that is no longer on disk -> a plain explanatory message
//
// THE PDF CLICK PROBLEM
// A PDF preview has to be an <iframe>/<object>, and those swallow every
// mouse event: the embedded PDF viewer consumes the click, so an onClick on
// the element (or any ancestor) never fires and the popup could not be
// opened at all. The fix is `pointer-events: none` on the embed plus a
// transparent overlay button above it — the preview still renders, but the
// click lands on something React can hear.

export const slipUrlFor = (slipImage) =>
  slipImage ? `${API_ORIGIN}/uploads/${encodeURIComponent(slipImage)}` : null;

export const isPdfSlip = (slipImage) => /\.pdf$/i.test(slipImage || "");

// ---------------------------------------------------------------- thumbnail
export function BankSlipThumbnail({
  slipImage,
  fallbackSrc = null,   // bundled placeholder used when nothing was uploaded
  missing = false,      // parent's "the file 404'd" state
  onMissing = () => {},
  onOpen,
  height = 260,
  border = "1px solid rgba(0,0,0,0.1)",
  muted = "#6c757d",
}) {
  const url = slipUrlFor(slipImage) || fallbackSrc;
  const pdf = isPdfSlip(slipImage);

  if (missing) {
    return (
      <div
        className="rounded-3 p-4 text-center"
        style={{ border, color: muted, fontSize: "12.5px" }}
      >
        Slip file not available — <code>{slipImage}</code> is no longer on the server.
      </div>
    );
  }

  if (!url) {
    return (
      <div className="rounded-3 p-4 text-center" style={{ border, color: muted, fontSize: "12.5px" }}>
        No bank slip was uploaded with this payment.
      </div>
    );
  }

  if (pdf) {
    return (
      <div className="position-relative rounded-3 overflow-hidden" style={{ border, height }}>
        {/* pointer-events:none so the embedded PDF viewer cannot eat the click */}
        <iframe
          src={`${url}#toolbar=0&navpanes=0`}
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
      src={url}
      alt="Bank slip"
      className="img-fluid rounded-3 object-fit-contain"
      title="Click to view full screen"
      onClick={onOpen}
      onError={onMissing}
      style={{ maxHeight: height, width: "100%", border, cursor: "zoom-in" }}
    />
  );
}

// -------------------------------------------------------------------- popup
// A Bootstrap modal-xl. The image is bounded (max-height 82vh, width/height
// auto) rather than sized, so the browser scales it by its own proportions
// and it can never be stretched. A PDF gets the same frame at full width,
// since a document viewer has no intrinsic aspect ratio to protect.
export function BankSlipModal({ slipImage, fallbackSrc = null, open, onClose, darkMode = false }) {
  // Escape closes.
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const url = slipUrlFor(slipImage) || fallbackSrc;
  const pdf = isPdfSlip(slipImage);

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
            {pdf ? (
              <iframe
                src={url}
                title="Bank slip full size"
                style={{ width: "100%", height: "82vh", border: "none", background: "#fff" }}
              />
            ) : (
              <img
                src={url}
                alt="Bank slip full size"
                className="img-fluid object-fit-contain rounded-3"
                style={{ maxHeight: "82vh", width: "auto", height: "auto", background: "#ffffff" }}
              />
            )}
          </div>

          <div className="modal-footer py-2">
            {/* Opening the raw file in a new tab is a deliberate opt-in for a
                PDF the admin wants to zoom in their own viewer — the popup
                itself never navigates or opens a tab on its own. */}
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline-secondary rounded-pill fw-bold px-4"
              style={{ fontSize: 13 }}
            >
              Open original
            </a>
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
