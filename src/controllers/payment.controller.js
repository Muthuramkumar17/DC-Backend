const Payment = require("../models/Payment.js");
const Order = require("../models/Order.js");
const generateCounter = require("../utils/generateCounter.js");
const { successResponse, errorResponse } = require("../utils/response.js");
const {
  getOrderPaidAmount,
  getOrderStatusAfterPayment,
  isSiteVisitOrder,
} = require("../utils/orderPaymentState.js");

const payableTotal = (order) => Math.max(
  0,
  Math.round(Number(order.totalAmount || 0) - Number(order.discountAmount || 0)),
);

const updateOrderAdjustments = async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    if (!order) return errorResponse(res, "Order not found", 404);
    if (
      String(order.status || "").toUpperCase() === "CANCELLED" ||
      String(order.paymentStatus || "").toUpperCase() === "PAID"
    ) {
      return errorResponse(res, "Payment adjustments are unavailable for cancelled or fully paid orders.", 400);
    }

    const discountAmount = Number(req.body.discountAmount || 0);
    if (!Number.isFinite(discountAmount) || discountAmount < 0) {
      return errorResponse(res, "Discount must be zero or a positive amount.", 400);
    }
    if (discountAmount > Number(order.totalAmount || 0)) {
      return errorResponse(res, "Discount cannot exceed the order total.", 400);
    }

    const paymentRows = await Payment.find({ orderId: order._id }).select("amount").lean();
    const paidAmount = getOrderPaidAmount(order, paymentRows);
    if (paidAmount >= payableTotal(order)) {
      return errorResponse(res, "Payment adjustments are unavailable after full payment.", 400);
    }
    const beforeRoundOff = Math.round((Number(order.totalAmount || 0) - discountAmount) * 100) / 100;
    const adjustedTotal = Math.max(0, Math.round(beforeRoundOff));
    const roundOffAmount = Math.round((adjustedTotal - beforeRoundOff) * 100) / 100;
    if (adjustedTotal + 0.01 < paidAmount) {
      return errorResponse(res, "The adjusted total cannot be below the amount already paid.", 400);
    }

    order.discountAmount = discountAmount;
    order.roundOffAmount = roundOffAmount;
    order.paidAmount = paidAmount;
    order.amountReceived = paidAmount;
    order.balanceAmount = Math.max(0, adjustedTotal - paidAmount);
    order.paymentStatus = paidAmount + 0.01 >= adjustedTotal ? "PAID" : paidAmount > 0 ? "PENDING" : "UNPAID";
    order.updatedBy = req.user?.userId || null;
    await order.save();
    return successResponse(res, order, "Payment adjustments updated successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const createPayment = async (req, res) => {
  try {
    const { orderId, amount, paymentMethod, transactionReference, notes } = req.body;
    if (!orderId || !Number.isFinite(Number(amount)) || Number(amount) <= 0) return errorResponse(res, "A valid order and positive payment amount are required.", 400);
    const order = await Order.findById(orderId);
    if (!order) return errorResponse(res, "Order not found", 404);
    const existingPayments = await Payment.find({ orderId }).select("amount").lean();
    const paidAmount = getOrderPaidAmount(order, existingPayments);
    const received = Math.round(Number(amount) * 100) / 100;
    const balance = Math.max(0, payableTotal(order) - paidAmount);
    if (received > balance + 0.01) return errorResponse(res, "Payment cannot exceed the outstanding balance.", 400);
    const installmentNumber = existingPayments.length + 1;
    const nextPaid = Math.round((paidAmount + received) * 100) / 100;
    const isPaid = nextPaid >= payableTotal(order) - 0.01;
    const generatedCode = await generateCounter("payment", "PAY");
    const item = await Payment.create({
      orderId, customerId: order.customerId, paymentMethod: paymentMethod || "CASH", paymentType: isPaid ? "FULL" : installmentNumber === 1 ? "ADVANCE" : "PARTIAL", amount: received, installmentNumber, transactionReference: transactionReference || null, notes: notes || null, status: "PAID", paidAt: new Date(),
      paymentNumber: generatedCode,
      createdBy: req.user?.userId || null,
    });
    const isSiteVisit = isSiteVisitOrder(order);
    const nextStatus = isSiteVisit
      ? !isPaid
        ? "PAYMENT_PENDING"
        : ["PAYMENT_PENDING", "QUOTED", "COMPLETED"].includes(order.status)
          ? "CONFIRMED"
          : order.status
      : order.status;
    const paymentUpdate = {
      paymentMethod: paymentMethod || order.paymentMethod || null,
      paymentStatus: isPaid ? "PAID" : "PENDING",
      amountReceived: nextPaid,
      paidAmount: nextPaid,
      balanceAmount: Math.max(0, payableTotal(order) - nextPaid),
      transactionRef: transactionReference || order.transactionRef || null,
      updatedBy: req.user?.userId || null,
    };
    if (isSiteVisit && order.status !== nextStatus) {
      paymentUpdate.status = nextStatus;
      paymentUpdate.siteVisitStatus = nextStatus;
      paymentUpdate.$push = {
        statusHistory: {
          status: nextStatus,
          changedAt: new Date(),
          changedBy: req.user?.userId || null,
          note: isPaid ? "Payment completed; site visit is confirmed." : "Partial payment recorded; balance remains pending.",
        },
      };
    } else {
      const completedStatus = getOrderStatusAfterPayment(order, isPaid);
      if (completedStatus) {
        paymentUpdate.status = completedStatus;
        paymentUpdate.deliveredAt = order.deliveredAt || new Date();
        paymentUpdate.$push = {
          statusHistory: {
            status: completedStatus,
            changedAt: new Date(),
            changedBy: req.user?.userId || null,
            note: "Payment completed; fulfillment is complete.",
          },
        };
      }
    }
    await Order.findByIdAndUpdate(orderId, paymentUpdate);
    return successResponse(res, item, "Payment created successfully", 201);
  } catch (error) { return errorResponse(res, error.message); }
};

const getPayments = async (req, res) => {
  try {
    const items = await Payment.find(req.query.orderId ? { orderId: req.query.orderId } : {}).sort({ createdAt: 1 });
    return successResponse(res, items, "Payments fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const getPaymentById = async (req, res) => {
  try {
    const item = await Payment.findById(req.params.id);
    if (!item) return errorResponse(res, "Payment not found", 404);
    return successResponse(res, item, "Payment fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const updatePayment = async (req, res) => {
  try {
    const item = await Payment.findByIdAndUpdate(req.params.id, { ...req.body, updatedBy: req.user?.userId || null }, { new: true, runValidators: true });
    if (!item) return errorResponse(res, "Payment not found", 404);
    return successResponse(res, item, "Payment updated successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const deletePayment = async (req, res) => {
  try {
    const item = await Payment.findByIdAndUpdate(req.params.id, { isActive: false, updatedBy: req.user?.userId || null }, { new: true });
    if (!item) return errorResponse(res, "Payment not found", 404);
    return successResponse(res, item, "Payment deleted successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

module.exports = { createPayment, updateOrderAdjustments, getPayments, getPaymentById, updatePayment, deletePayment };

