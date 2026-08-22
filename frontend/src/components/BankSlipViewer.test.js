import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";

// The component reaches the network through the shared axios instance, so that
// is the seam the test controls. API_ORIGIN is mocked too because utils/fileUrls
// imports it at module load.
jest.mock("../services/api", () => ({
  __esModule: true,
  API_ORIGIN: "http://localhost:5000",
  default: { get: jest.fn() },
}));

import API from "../services/api";
import { BankSlipThumbnail, BankSlipModal } from "./BankSlipViewer";

const PAYMENT_ID = "6a55a369d5267df2c58756a2";

// jsdom implements neither of these; the component's whole point is that it
// renders bytes through an object URL, so they have to exist to be asserted on.
//
// These are installed in beforeEach, NOT beforeAll, on purpose: Create React
// App's jest config sets resetMocks:true, which strips the implementation off
// every jest.fn() before each test. Installed once in beforeAll, createObjectURL
// would survive as a mock that returns undefined, and every success-path
// assertion would fail against a permanent "Loading bank slip…".
let created = [];
let revoked = [];

beforeEach(() => {
  created = [];
  revoked = [];

  URL.createObjectURL = jest.fn((blob) => {
    const url = `blob:mock/${created.length}`;
    created.push({ url, type: blob?.type });
    return url;
  });
  URL.revokeObjectURL = jest.fn((url) => revoked.push(url));
});

/** Resolves the slip request with a blob of the given content type. */
function respondWith(type) {
  API.get.mockResolvedValue({ data: new Blob(["slip-bytes"], { type }) });
}

/** Rejects the slip request with an HTTP status, as axios shapes it. */
function respondStatus(status) {
  API.get.mockRejectedValue({ response: { status } });
}

describe("payment slips are fetched over the authenticated endpoint", () => {
  test("requests /files/payment-slip/:id as a blob, never a /uploads path", async () => {
    respondWith("image/avif");

    render(
      <BankSlipThumbnail paymentId={PAYMENT_ID} slipImage="bank slip.avif" onOpen={() => {}} />
    );

    await waitFor(() => expect(API.get).toHaveBeenCalled());

    const [path, config] = API.get.mock.calls[0];
    expect(path).toBe(`/files/payment-slip/${PAYMENT_ID}`);
    expect(config).toEqual(expect.objectContaining({ responseType: "blob" }));

    // The regression this fix exists to prevent: no request, and no rendered
    // src anywhere, may point at the public static path.
    const everyRequestedPath = API.get.mock.calls.map(([p]) => String(p)).join(" ");
    expect(everyRequestedPath).not.toMatch(/\/uploads\//);

    const img = await screen.findByAltText("Bank slip");
    expect(img).toHaveAttribute("src", expect.stringMatching(/^blob:/));
    expect(img.getAttribute("src")).not.toMatch(/uploads/);
  });

  test("no request is made when the payment has no slip filename", async () => {
    render(<BankSlipThumbnail paymentId={PAYMENT_ID} slipImage="" onOpen={() => {}} />);

    expect(await screen.findByText(/No bank slip was uploaded/i)).toBeInTheDocument();
    expect(API.get).not.toHaveBeenCalled();
  });

  test("a closed popup fetches nothing", () => {
    render(
      <BankSlipModal
        paymentId={PAYMENT_ID}
        slipImage="bank slip.avif"
        open={false}
        onClose={() => {}}
      />
    );
    expect(API.get).not.toHaveBeenCalled();
  });
});

describe("authorization failures are surfaced, not mistaken for missing files", () => {
  test("403 shows a not-authorized message and renders no slip", async () => {
    respondStatus(403);

    render(
      <BankSlipThumbnail paymentId={PAYMENT_ID} slipImage="bank slip.avif" onOpen={() => {}} />
    );

    expect(await screen.findByText(/not authorized to view this bank slip/i)).toBeInTheDocument();
    expect(screen.queryByAltText("Bank slip")).not.toBeInTheDocument();
  });

  test("401 shows the same not-authorized message", async () => {
    respondStatus(401);

    render(
      <BankSlipThumbnail paymentId={PAYMENT_ID} slipImage="bank slip.avif" onOpen={() => {}} />
    );

    expect(await screen.findByText(/not authorized to view this bank slip/i)).toBeInTheDocument();
  });

  test("404 reports the file as gone, distinctly from a denial", async () => {
    respondStatus(404);
    const onMissing = jest.fn();

    render(
      <BankSlipThumbnail
        paymentId={PAYMENT_ID}
        slipImage="bank slip.avif"
        onMissing={onMissing}
        onOpen={() => {}}
      />
    );

    expect(await screen.findByText(/no longer on the server/i)).toBeInTheDocument();
    await waitFor(() => expect(onMissing).toHaveBeenCalled());
  });
});

describe("the popup behaves exactly as before", () => {
  test("an image opens, bounded by its own proportions", async () => {
    respondWith("image/avif");

    render(
      <BankSlipModal
        paymentId={PAYMENT_ID}
        slipImage="bank slip.avif"
        open
        onClose={() => {}}
      />
    );

    const img = await screen.findByAltText("Bank slip full size");
    expect(img).toHaveAttribute("src", expect.stringMatching(/^blob:/));
    // Bounded, not sized — the browser keeps the aspect ratio.
    expect(img).toHaveStyle({ maxHeight: "82vh", width: "auto", height: "auto" });
  });

  test("a PDF opens in the embedded viewer", async () => {
    respondWith("application/pdf");

    const { container } = render(
      <BankSlipModal
        paymentId={PAYMENT_ID}
        slipImage="deposit.pdf"
        open
        onClose={() => {}}
      />
    );

    await waitFor(() => {
      const frame = container.querySelector('iframe[title="Bank slip full size"]');
      expect(frame).toBeTruthy();
      expect(frame.getAttribute("src")).toMatch(/^blob:/);
    });
  });

  test("a PDF thumbnail stays clickable through the transparent overlay", async () => {
    respondWith("application/pdf");
    const onOpen = jest.fn();

    const { container } = render(
      <BankSlipThumbnail paymentId={PAYMENT_ID} slipImage="deposit.pdf" onOpen={onOpen} />
    );

    const frame = await waitFor(() => {
      const f = container.querySelector('iframe[title="Bank slip preview"]');
      expect(f).toBeTruthy();
      return f;
    });
    // The embed must not eat the click...
    expect(frame).toHaveStyle({ pointerEvents: "none" });
    // ...so the overlay button above it is what opens the popup.
    fireEvent.click(screen.getByLabelText("View bank slip full screen"));
    expect(onOpen).toHaveBeenCalled();
  });

  test("Escape closes the popup", async () => {
    respondWith("image/avif");
    const onClose = jest.fn();

    render(
      <BankSlipModal paymentId={PAYMENT_ID} slipImage="bank slip.avif" open onClose={onClose} />
    );
    await screen.findByAltText("Bank slip full size");

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });

  test("'Open original' hands over the authenticated blob, not a public URL", async () => {
    respondWith("image/avif");

    render(
      <BankSlipModal paymentId={PAYMENT_ID} slipImage="bank slip.avif" open onClose={() => {}} />
    );

    const link = await screen.findByText("Open original");
    expect(link).toHaveAttribute("href", expect.stringMatching(/^blob:/));
    expect(link.getAttribute("href")).not.toMatch(/uploads/);
    expect(link).toHaveAttribute("target", "_blank");
  });

  test("the object URL is revoked only after a grace period, so an opened tab survives", async () => {
    respondWith("image/avif");

    const { unmount } = render(
      <BankSlipModal paymentId={PAYMENT_ID} slipImage="bank slip.avif" open onClose={() => {}} />
    );
    // Resolve the fetch on real timers first — waitFor and a frozen clock do
    // not mix. The revoke timer is only scheduled at unmount, so switching
    // afterwards still captures it.
    await screen.findByAltText("Bank slip full size");
    expect(created).toHaveLength(1);

    jest.useFakeTimers();
    unmount();
    expect(revoked).toHaveLength(0); // not revoked immediately
    jest.advanceTimersByTime(60000);
    expect(revoked).toContain(created[0].url);

    jest.useRealTimers();
  });
});
