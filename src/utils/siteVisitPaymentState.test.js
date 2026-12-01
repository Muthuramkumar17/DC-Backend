const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getSiteVisitPaymentStatus,
  getSiteVisitStatusForPaymentState,
} = require("./siteVisitPaymentState.js");

test("payment reconciliation calculates site-visit payment status", () => {
  assert.equal(getSiteVisitPaymentStatus({ paidAmount: 1000, totalAmount: 1000 }), "PAID");
  assert.equal(getSiteVisitPaymentStatus({ paidAmount: 999.995, totalAmount: 1000 }), "PAID");
  assert.equal(getSiteVisitPaymentStatus({ paidAmount: 250, totalAmount: 1000 }), "PENDING");
  assert.equal(
    getSiteVisitPaymentStatus({ paidAmount: 0, totalAmount: 1000, currentStatus: "NOT_REQUIRED" }),
    "NOT_REQUIRED",
  );
  assert.equal(getSiteVisitPaymentStatus({ paidAmount: 0, totalAmount: 1000 }), "PENDING");
});

test("payment reconciliation preserves operational and terminal site-visit statuses", () => {
  for (const status of ["CONFIRMED", "ASSIGNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]) {
    assert.equal(
      getSiteVisitStatusForPaymentState({
        status,
        paidAmount: 0,
        totalAmount: 2000,
        hasQuote: true,
      }),
      status,
    );
  }
});

test("payment reconciliation advances quote/payment states without changing completion", () => {
  assert.equal(
    getSiteVisitStatusForPaymentState({
      status: "QUOTED",
      paidAmount: 500,
      totalAmount: 2000,
      hasQuote: true,
    }),
    "PAYMENT_PENDING",
  );
  assert.equal(
    getSiteVisitStatusForPaymentState({
      status: "PAYMENT_PENDING",
      paidAmount: 2000,
      totalAmount: 2000,
      hasQuote: true,
    }),
    "CONFIRMED",
  );
});
