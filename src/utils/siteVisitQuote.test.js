const test = require("node:test");
const assert = require("node:assert/strict");
const { applySiteVisitQuote } = require("./siteVisitQuote.js");

test("saves a quoted amount and prices the pending site-visit item", () => {
  const order = {
    requiresSiteVisit: true,
    status: "QUOTED",
    siteVisitReport: { notes: "Measured" },
    items: [{ quantity: 1, unitPrice: 0, taxAmount: 0, totalAmount: 0, pricePending: true }],
    paidAmount: 0,
  };

  applySiteVisitQuote(order, "1250.50");

  assert.equal(order.siteVisitReport.quotedAmount, 1250.5);
  assert.equal(order.items[0].unitPrice, 1250.5);
  assert.equal(order.items[0].pricePending, false);
  assert.equal(order.totalAmount, 1250.5);
  assert.equal(order.balanceAmount, 1250.5);
});

test("rejects invalid quote amounts and quotes before the quoted status", () => {
  const order = {
    requiresSiteVisit: true,
    status: "SITE_VISIT_PENDING",
    items: [{ quantity: 1, pricePending: true }],
  };

  assert.throws(() => applySiteVisitQuote(order, 0), /greater than zero/);
  assert.throws(() => applySiteVisitQuote(order, 1000), /status is Quoted/);
});

test("accepts a quote when the site-visit group is Quoted and rejects multi-item orders", () => {
  const order = {
    requiresSiteVisit: true,
    status: "PENDING",
    fulfillmentGroups: [{ type: "SITE_VISIT", status: "QUOTED" }],
    items: [{ quantity: 1, pricePending: true }],
  };

  assert.doesNotThrow(() => applySiteVisitQuote(order, 1250));
  order.items.push({ quantity: 1, pricePending: false });
  assert.throws(() => applySiteVisitQuote(order, 1500), /single order item/);
});
