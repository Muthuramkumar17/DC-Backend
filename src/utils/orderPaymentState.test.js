const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getOrderPaidAmount,
  getOrderStatusAfterPayment,
  getOrderStatusAfterPaymentGuard,
  hasOutstandingOrderPayment,
} = require("./orderPaymentState.js");

test("holds regular completed orders at payment pending while a balance remains", () => {
  const order = { totalAmount: 1600, paidAmount: 0, status: "IN_PROGRESS" };

  assert.equal(hasOutstandingOrderPayment(order), true);
  assert.equal(getOrderStatusAfterPaymentGuard(order, "COMPLETED"), "PAYMENT_PENDING");
});

test("allows completion after payment is fully recorded", () => {
  const order = { totalAmount: 1600, paidAmount: 600, amountReceived: 600 };
  const payments = [{ amount: 600 }, { amount: 1000 }];

  assert.equal(getOrderPaidAmount(order, payments), 1600);
  assert.equal(hasOutstandingOrderPayment(order, payments), false);
  assert.equal(getOrderStatusAfterPaymentGuard(order, "COMPLETED", payments), "COMPLETED");
});

test("does not change site-visit completion behavior", () => {
  const order = {
    requiresSiteVisit: true,
    totalAmount: 1600,
    paidAmount: 0,
  };

  assert.equal(getOrderStatusAfterPaymentGuard(order, "COMPLETED"), "COMPLETED");
  assert.equal(getOrderStatusAfterPayment(order, true), null);
});

test("completes a fulfilled regular order after full payment", () => {
  const order = {
    status: "PAYMENT_PENDING",
    fulfillmentGroups: [{ type: "DELIVERY", status: "COMPLETED" }],
  };

  assert.equal(getOrderStatusAfterPayment(order, true), "COMPLETED");
  assert.equal(getOrderStatusAfterPayment(order, false), null);
});

test("does not complete a paid order before fulfillment is finished", () => {
  const order = {
    status: "PAYMENT_PENDING",
    fulfillmentGroups: [{ type: "DELIVERY", status: "IN_PROGRESS" }],
  };

  assert.equal(getOrderStatusAfterPayment(order, true), null);
});
