/**
 * One-off backfill: issue tracking numbers to delivery records that were
 * approved before the generator existed.
 *
 * Why this is needed: no frontend ever sent a trackingNumber, and the backend
 * never created one, so every MaterialRequest kept the schema default of "".
 * approveRequest now issues one (see MaterialRequestController.nextTrackingNumber),
 * but records already past approval will never pass through that code again and
 * would show "Not assigned yet" on Admin -> Delivery Tracking forever.
 *
 * These are real numbers from the same Counter sequence used by approveRequest
 * and by PaymentController's receipt numbers — not placeholder text.
 *
 * Safe to re-run: records that already have a tracking number are skipped.
 *
 *   node scripts/backfillDeliveryTrackingNumbers.js
 */
const dns = require("dns");
dns.setServers(["1.1.1.1", "8.8.8.8"]);
dns.setDefaultResultOrder("ipv4first");

require("dotenv").config();
const mongoose = require("mongoose");
const MaterialRequest = require("../models/MaterialRequest");
const Counter = require("../models/Counter");

// Deliberately mirrors nextTrackingNumber in MaterialRequestController so the
// backfilled codes are indistinguishable from newly issued ones.
const nextTrackingNumber = async (when) => {
  const datePart =
    when.getFullYear().toString() +
    String(when.getMonth() + 1).padStart(2, "0") +
    String(when.getDate()).padStart(2, "0");
  const counter = await Counter.findByIdAndUpdate(
    "deliveryTracking",
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `OGR-DLV-${datePart}-${String(counter.seq).padStart(6, "0")}`;
};

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);

  // Anything that reached approval should carry a tracking number. $in on the
  // post-approval statuses leaves Pending/Rejected records alone — they have no
  // delivery to track.
  const pending = await MaterialRequest.find({
    status: { $in: ["Approved", "In Transit", "Delivered"] },
    $or: [{ trackingNumber: "" }, { trackingNumber: null }, { trackingNumber: { $exists: false } }],
  });

  console.log(`records needing a tracking number: ${pending.length}`);

  for (const request of pending) {
    // Date the code by when the order was actually approved (falling back to
    // creation) so the yyyymmdd segment stays meaningful.
    const when = request.approvedDate || request.createdAt || new Date();
    const number = await nextTrackingNumber(new Date(when));

    // $set rather than save(): some older MaterialRequest rows predate fields
    // that are now required, and a full-document save would fail validation for
    // reasons unrelated to the tracking number.
    await MaterialRequest.updateOne({ _id: request._id }, { $set: { trackingNumber: number } });
    console.log(`  ${request._id} -> ${number}`);
  }

  console.log("done");
  await mongoose.disconnect();
})();
