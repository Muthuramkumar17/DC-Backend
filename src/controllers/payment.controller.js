const Payment = require("../models/Payment.js");
const Order = require("../models/Order.js");
const generateCounter = require("../utils/generateCounter.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const createPayment = async (req, res) => {
  try {
    const { orderId, amount, paymentMethod, transactionReference, notes } = req.body;
    if (!orderId || !Number.isFinite(Number(amount)) || Number(amount) <= 0) return errorResponse(res, "A valid order and positive payment amount are required.", 400);
    const order = await Order.findById(orderId);
    if (!order) return errorResponse(res, "Order not found", 404);
    const paidAmount = Number(order.paidAmount ?? order.amountReceived ?? 0);
    const received = Math.round(Number(amount) * 100) / 100;
    const balance = Math.max(0, Number(order.totalAmount || 0) - paidAmount);
    if (received > balance + 0.01) return errorResponse(res, "Payment cannot exceed the outstanding balance.", 400);
    const installmentNumber = await Payment.countDocuments({ orderId }) + 1;
    const nextPaid = Math.round((paidAmount + received) * 100) / 100;
    const isPaid = nextPaid >= Number(order.totalAmount || 0) - 0.01;
    const generatedCode = await generateCounter("payment", "PAY");
    const item = await Payment.create({
      orderId, customerId: order.customerId, paymentMethod: paymentMethod || "CASH", paymentType: isPaid ? "FULL" : installmentNumber === 1 ? "ADVANCE" : "PARTIAL", amount: received, installmentNumber, transactionReference: transactionReference || null, notes: notes || null, status: "PAID", paidAt: new Date(),
      paymentNumber: generatedCode,
      createdBy: req.user?.userId || null,
    });
    const isSiteVisit = order.requiresSiteVisit || order.siteVisitStatus || (order.fulfillmentGroups || []).some((group) => group.type === "SITE_VISIT");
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
      balanceAmount: Math.max(0, Number(order.totalAmount || 0) - nextPaid),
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

module.exports = { createPayment, getPayments, getPaymentById, updatePayment, deletePayment };

