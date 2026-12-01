const OrderStatus = require("../models/OrderStatus.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const DEFAULT_ORDER_STATUSES = [
  {
    code: "DRAFT",
    label: "Draft",
    stageIndex: 0,
    allowedTransitions: ["PENDING", "SITE_VISIT_PENDING", "CONFIRMED", "ASSIGNED", "CANCELLED"],
    isInitial: true,
    isTerminal: false,
    displayOrder: 1,
  },
  {
    code: "PENDING",
    label: "Pending",
    stageIndex: 0,
    allowedTransitions: ["SITE_VISIT_PENDING", "CONFIRMED", "ASSIGNED", "IN_PROGRESS", "CANCELLED"],
    isInitial: true,
    isTerminal: false,
    displayOrder: 2,
  },
  {
    code: "SITE_VISIT_PENDING",
    label: "Site Visit",
    stageIndex: 1,
    allowedTransitions: ["QUOTED", "CONFIRMED", "ASSIGNED", "CANCELLED"],
    isInitial: true,
    isTerminal: false,
    displayOrder: 3,
  },
  {
    code: "QUOTED",
    label: "Quoted",
    stageIndex: 1,
    allowedTransitions: ["PAYMENT_PENDING", "CONFIRMED", "ASSIGNED", "CANCELLED"],
    isInitial: false,
    isTerminal: false,
    displayOrder: 4,
  },
  {
    code: "PAYMENT_PENDING",
    label: "Payment Pending",
    stageIndex: 2,
    allowedTransitions: ["CONFIRMED", "CANCELLED"],
    isInitial: false,
    isTerminal: false,
    displayOrder: 5,
  },
  {
    code: "CONFIRMED",
    label: "Confirmed",
    stageIndex: 1,
    allowedTransitions: ["ASSIGNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"],
    isInitial: false,
    isTerminal: false,
    displayOrder: 5,
  },
  {
    code: "ASSIGNED",
    label: "Assigned",
    stageIndex: 1,
    allowedTransitions: ["IN_PROGRESS", "COMPLETED", "CANCELLED"],
    isInitial: false,
    isTerminal: false,
    displayOrder: 6,
  },
  {
    code: "IN_PROGRESS",
    label: "In Progress",
    stageIndex: 2,
    allowedTransitions: ["COMPLETED", "CANCELLED"],
    isInitial: false,
    isTerminal: false,
    displayOrder: 7,
  },
  {
    code: "COMPLETED",
    label: "Completed",
    stageIndex: 3,
    allowedTransitions: [],
    isInitial: false,
    isTerminal: true,
    displayOrder: 8,
  },
  {
    code: "CANCELLED",
    label: "Cancelled",
    stageIndex: 3,
    allowedTransitions: [],
    isInitial: false,
    isTerminal: true,
    displayOrder: 9,
  },
];

const ensureDefaultOrderStatuses = async () => {
  await OrderStatus.bulkWrite(
    DEFAULT_ORDER_STATUSES.map((status) => ({
      updateOne: {
        filter: { code: status.code },
        update: { $setOnInsert: status },
        upsert: true,
      },
    })),
    { ordered: false },
  );
};

const getOrderStatuses = async (req, res) => {
  try {
    await ensureDefaultOrderStatuses();
    const filter = req.query.includeInactive === "true" ? {} : { isActive: { $ne: false } };
    const items = await OrderStatus.find(filter).sort({ displayOrder: 1, code: 1 }).lean();
    return successResponse(res, items, "Order statuses fetched successfully");
  } catch (error) {
    return errorResponse(res, error.message);
  }
};

const createOrderStatus = async (req, res) => {
  try {
    const item = await OrderStatus.create(req.body);
    return successResponse(res, item, "Order status created successfully", 201);
  } catch (error) {
    return errorResponse(res, error.message, 400);
  }
};

const updateOrderStatus = async (req, res) => {
  try {
    const item = await OrderStatus.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!item) return errorResponse(res, "Order status not found", 404);
    return successResponse(res, item, "Order status updated successfully");
  } catch (error) {
    return errorResponse(res, error.message, 400);
  }
};

module.exports = {
  ensureDefaultOrderStatuses,
  getOrderStatuses,
  createOrderStatus,
  updateOrderStatus,
};
