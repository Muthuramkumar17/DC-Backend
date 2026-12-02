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
    icon: "document",
    trackingSteps: [],
  },
  {
    code: "PENDING",
    label: "Pending",
    stageIndex: 0,
    allowedTransitions: ["SITE_VISIT_PENDING", "CONFIRMED", "ASSIGNED", "IN_PROGRESS", "CANCELLED"],
    isInitial: true,
    isTerminal: false,
    displayOrder: 2,
    icon: "receipt",
    trackingSteps: [
      { flow: "ORDER", sequence: 0, label: "Order Placed", shortLabel: "Placed" },
      { flow: "SITE_VISIT", sequence: 0, label: "Order Placed", shortLabel: "Placed" },
    ],
  },
  {
    code: "SITE_VISIT_PENDING",
    label: "Site Visit",
    stageIndex: 1,
    allowedTransitions: ["QUOTED", "CONFIRMED", "ASSIGNED", "CANCELLED"],
    isInitial: true,
    isTerminal: false,
    displayOrder: 3,
    icon: "location",
    trackingSteps: [
      { flow: "SITE_VISIT", sequence: 1, label: "Site Visit Scheduled", shortLabel: "Visit Scheduled" },
    ],
  },
  {
    code: "QUOTED",
    label: "Quoted",
    stageIndex: 1,
    allowedTransitions: ["PAYMENT_PENDING", "CONFIRMED", "ASSIGNED", "CANCELLED"],
    isInitial: false,
    isTerminal: false,
    displayOrder: 4,
    icon: "quote",
    trackingSteps: [
      { flow: "SITE_VISIT", sequence: 2, label: "Quote Shared", shortLabel: "Quote" },
    ],
  },
  {
    code: "PAYMENT_PENDING",
    label: "Payment Pending",
    stageIndex: 2,
    allowedTransitions: ["CONFIRMED", "CANCELLED"],
    isInitial: false,
    isTerminal: false,
    displayOrder: 5,
    icon: "pending",
    trackingSteps: [
      { flow: "ORDER", sequence: 4, label: "Payment Pending", shortLabel: "Payment" },
      { flow: "SITE_VISIT", sequence: 3, label: "Payment Pending", shortLabel: "Payment" },
    ],
  },
  {
    code: "CONFIRMED",
    label: "Confirmed",
    stageIndex: 1,
    allowedTransitions: ["ASSIGNED", "IN_PROGRESS", "COMPLETED", "CANCELLED"],
    isInitial: false,
    isTerminal: false,
    displayOrder: 5,
    icon: "verified",
    trackingSteps: [
      { flow: "ORDER", sequence: 1, label: "Confirmed" },
      { flow: "SITE_VISIT", sequence: 4, label: "Confirmed" },
    ],
  },
  {
    code: "ASSIGNED",
    label: "Assigned",
    stageIndex: 1,
    allowedTransitions: ["IN_PROGRESS", "COMPLETED", "CANCELLED"],
    isInitial: false,
    isTerminal: false,
    displayOrder: 6,
    icon: "technician",
    trackingSteps: [
      { flow: "ORDER", sequence: 2, label: "Technician Assigned", shortLabel: "Technician" },
      { flow: "SITE_VISIT", sequence: 5, label: "Technician Assigned", shortLabel: "Technician" },
    ],
  },
  {
    code: "IN_PROGRESS",
    label: "In Progress",
    stageIndex: 2,
    allowedTransitions: ["COMPLETED", "CANCELLED"],
    isInitial: false,
    isTerminal: false,
    displayOrder: 7,
    icon: "progress",
    trackingSteps: [
      { flow: "ORDER", sequence: 3, label: "In Progress" },
      { flow: "SITE_VISIT", sequence: 6, label: "In Progress" },
    ],
  },
  {
    code: "COMPLETED",
    label: "Completed",
    stageIndex: 3,
    allowedTransitions: [],
    isInitial: false,
    isTerminal: true,
    displayOrder: 8,
    icon: "completed",
    trackingSteps: [
      { flow: "ORDER", sequence: 5, label: "Completed" },
      { flow: "SITE_VISIT", sequence: 7, label: "Completed" },
    ],
  },
  {
    code: "CANCELLED",
    label: "Cancelled",
    stageIndex: 3,
    allowedTransitions: [],
    isInitial: false,
    isTerminal: true,
    isCancellation: true,
    displayOrder: 9,
    icon: "cancelled",
    trackingSteps: [
      { flow: "ORDER", sequence: 6, label: "Cancelled" },
      { flow: "SITE_VISIT", sequence: 8, label: "Cancelled" },
    ],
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

  for (const field of ["stageIndex", "allowedTransitions", "isInitial", "isTerminal", "displayOrder"]) {
    await OrderStatus.bulkWrite(
      DEFAULT_ORDER_STATUSES.map((status) => ({
        updateOne: {
          filter: { code: status.code, [field]: { $exists: false } },
          update: { $set: { [field]: status[field] } },
        },
      })),
      { ordered: false },
    );
  }

  const statusesWithTracking = DEFAULT_ORDER_STATUSES.filter((status) => status.trackingSteps.length);
  await OrderStatus.bulkWrite(
    statusesWithTracking.map((status) => ({
      updateOne: {
        filter: {
          code: status.code,
          $or: [{ trackingSteps: { $exists: false } }, { trackingSteps: { $size: 0 } }],
        },
        update: { $set: { trackingSteps: status.trackingSteps } },
      },
    })),
    { ordered: false },
  );
  await OrderStatus.updateOne(
    { code: "PAYMENT_PENDING", trackingSteps: { $not: { $elemMatch: { flow: "ORDER" } } } },
    {
      $push: {
        trackingSteps: { flow: "ORDER", sequence: 4, label: "Payment Pending", shortLabel: "Payment" },
      },
    },
  );
  await OrderStatus.updateOne(
    { code: "COMPLETED", trackingSteps: { $elemMatch: { flow: "ORDER", sequence: 4 } } },
    { $set: { "trackingSteps.$[step].sequence": 5 } },
    { arrayFilters: [{ "step.flow": "ORDER", "step.sequence": 4 }] },
  );
  await OrderStatus.updateOne(
    { code: "CANCELLED", trackingSteps: { $elemMatch: { flow: "ORDER", sequence: 5 } } },
    { $set: { "trackingSteps.$[step].sequence": 6 } },
    { arrayFilters: [{ "step.flow": "ORDER", "step.sequence": 5 }] },
  );
  await OrderStatus.bulkWrite(
    DEFAULT_ORDER_STATUSES.map((status) => ({
      updateOne: {
        filter: { code: status.code, icon: { $exists: false } },
        update: { $set: { icon: status.icon } },
      },
    })),
    { ordered: false },
  );
  await OrderStatus.updateOne(
    { code: "CANCELLED", isCancellation: { $ne: true } },
    { $set: { isCancellation: true } },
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
