const getSiteVisitStatusForPaymentState = ({ status, paidAmount, totalAmount, hasQuote }) => {
  const currentStatus = String(status || "").toUpperCase();
  const paid = Number(paidAmount || 0);
  const total = Number(totalAmount || 0);
  const isOperationalOrTerminal =
    ["CONFIRMED", "ASSIGNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"].includes(currentStatus);

  if (isOperationalOrTerminal) return currentStatus;
  if (
    paid + 0.01 >= total &&
    ["SITE_VISIT_PENDING", "QUOTED", "PAYMENT_PENDING"].includes(currentStatus)
  ) {
    return "CONFIRMED";
  }
  if (paid + 0.01 < total && paid > 0 && hasQuote) return "PAYMENT_PENDING";
  return currentStatus;
};

const getSiteVisitPaymentStatus = ({ paidAmount, totalAmount, currentStatus }) => {
  const paid = Number(paidAmount || 0);
  const total = Number(totalAmount || 0);
  if (paid + 0.01 >= total) return "PAID";
  if (paid > 0) return "PENDING";
  return currentStatus || "PENDING";
};

module.exports = { getSiteVisitStatusForPaymentState, getSiteVisitPaymentStatus };
