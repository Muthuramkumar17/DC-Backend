const Order = require("../models/Order.js");
const Payment = require("../models/Payment.js");
const User = require("../models/User.js");
const { getWorkflowSnapshot } = require("../services/orderWorkflow.service.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const getOrderWorkflow = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).lean();
    if (!order) return errorResponse(res, "Order not found", 404);
    const payments = await Payment.find({ orderId: order._id }).lean();
    const actor = await User.findById(req.user?.userId)
      .populate("roleId", "canCreate canUpdate")
      .lean();
    const workflow = await getWorkflowSnapshot(order, {
      payments,
      canWrite: Boolean(actor?.roleId?.canCreate || actor?.roleId?.canUpdate),
    });
    return successResponse(
      res,
      workflow,
      "Order workflow fetched successfully",
    );
  } catch (error) {
    return errorResponse(res, error.message);
  }
};

module.exports = { getOrderWorkflow };
