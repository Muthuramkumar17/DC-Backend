const isSiteVisitOrder = (order) => Boolean(
  order?.requiresSiteVisit ||
  order?.siteVisitStatus ||
  (order?.fulfillmentGroups || []).some((group) => group.type === "SITE_VISIT") ||
  (order?.items || []).some(
    (item) => item.requiresSiteVisit || item.scheduleGroupKey === "SITE_VISIT",
  )
);

const getOrderPaidAmount = (order, payments = []) => Math.max(
  Number(order?.paidAmount || 0),
  Number(order?.amountReceived || 0),
  payments.reduce((total, payment) => total + Number(payment.amount || 0), 0),
);

const hasOutstandingOrderPayment = (order, payments = []) => {
  const totalAmount = Number(order?.totalAmount || 0);
  return totalAmount > 0 && getOrderPaidAmount(order, payments) + 0.01 < totalAmount;
};

const getOrderStatusAfterPaymentGuard = (order, status, payments = []) => {
  const nextStatus = String(status || "").trim().toUpperCase();
  if (
    nextStatus === "COMPLETED" &&
    !isSiteVisitOrder(order) &&
    hasOutstandingOrderPayment(order, payments)
  ) {
    return "PAYMENT_PENDING";
  }
  return nextStatus;
};

const getOrderStatusAfterPayment = (order, isPaid) => {
  if (
    !isPaid ||
    isSiteVisitOrder(order) ||
    String(order?.status || "").toUpperCase() !== "PAYMENT_PENDING"
  ) {
    return null;
  }

  const activeGroups = (order?.fulfillmentGroups || []).filter(
    (group) => String(group.status || "").toUpperCase() !== "CANCELLED",
  );
  const fulfillmentIsComplete = Boolean(order?.deliveredAt) || (
    activeGroups.length > 0 &&
    activeGroups.every((group) => String(group.status || "").toUpperCase() === "COMPLETED")
  );
  return fulfillmentIsComplete ? "COMPLETED" : null;
};

module.exports = {
  getOrderPaidAmount,
  getOrderStatusAfterPayment,
  getOrderStatusAfterPaymentGuard,
  hasOutstandingOrderPayment,
  isSiteVisitOrder,
};
