const OrderStatus = require("../models/OrderStatus.js");
const Order = require("../models/Order.js");
const { getApprovedSiteVisitQuote } = require("../utils/siteVisitQuote.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const DEFAULT_ORDER_STATUSES = [
  {
    code: "DRAFT",
    label: "Draft",
    stageIndex: 0,
    allowedTransitions: ["PENDING", "SITE_VISIT_PENDING", "ASSIGNED", "CANCELLED"],
    isInitial: true,
    isTerminal: false,
    workflowGroup: "PENDING",
    tone: "neutral",
    displayOrder: 1,
    icon: "document",
    trackingSteps: [],
  },
  {
    code: "PENDING",
    label: "Pending",
    stageIndex: 0,
    allowedTransitions: ["SITE_VISIT_PENDING", "ASSIGNED", "IN_PROGRESS", "CANCELLED"],
    isInitial: true,
    isTerminal: false,
    workflowGroup: "PENDING",
    tone: "neutral",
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
    allowedTransitions: ["QUOTED", "ASSIGNED", "CANCELLED"],
    isInitial: true,
    isTerminal: false,
    workflowGroup: "PENDING",
    tone: "siteVisit",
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
    allowedTransitions: ["ASSIGNED", "CANCELLED"],
    isInitial: false,
    isTerminal: false,
    workflowGroup: "PENDING",
    tone: "quote",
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
    allowedTransitions: ["CANCELLED"],
    isActive: true,
    isInitial: false,
    isTerminal: false,
    workflowGroup: "PENDING",
    tone: "neutral",
    displayOrder: 5,
    icon: "pending",
    trackingSteps: [],
  },
  {
    code: "ASSIGNED",
    label: "Assigned",
    stageIndex: 1,
    allowedTransitions: ["IN_PROGRESS", "COMPLETED", "CANCELLED"],
    isInitial: false,
    isTerminal: false,
    workflowGroup: "IN_PROGRESS",
    tone: "assigned",
    workflowAction: "ASSIGN_TECHNICIAN",
    displayOrder: 5,
    icon: "technician",
    trackingSteps: [
      { flow: "ORDER", sequence: 2, label: "Technician Assigned", shortLabel: "Technician" },
      { flow: "SITE_VISIT", sequence: 4, label: "Technician Assigned", shortLabel: "Technician" },
    ],
  },
  {
    code: "IN_PROGRESS",
    label: "In Progress",
    stageIndex: 2,
    allowedTransitions: ["COMPLETED", "CANCELLED"],
    isInitial: false,
    isTerminal: false,
    workflowGroup: "IN_PROGRESS",
    tone: "inProgress",
    workflowAction: "START_VISIT",
    displayOrder: 6,
    icon: "progress",
    trackingSteps: [
      { flow: "ORDER", sequence: 3, label: "In Progress" },
      { flow: "SITE_VISIT", sequence: 5, label: "In Progress" },
    ],
  },
  {
    code: "COMPLETED",
    label: "Completed",
    stageIndex: 3,
    allowedTransitions: [],
    isInitial: false,
    isTerminal: true,
    workflowGroup: "COMPLETED",
    tone: "completed",
    workflowAction: "COMPLETE_VISIT",
    displayOrder: 7,
    icon: "completed",
    trackingSteps: [
      { flow: "ORDER", sequence: 4, label: "Completed" },
      { flow: "SITE_VISIT", sequence: 6, label: "Completed" },
    ],
  },
  {
    code: "CANCELLED",
    label: "Cancelled",
    stageIndex: 3,
    allowedTransitions: [],
    isInitial: false,
    isTerminal: true,
    workflowGroup: "CANCELLED",
    tone: "cancelled",
    workflowAction: "CANCEL",
    isCancellation: true,
    displayOrder: 8,
    icon: "cancelled",
    trackingSteps: [
      { flow: "ORDER", sequence: 5, label: "Cancelled" },
      { flow: "SITE_VISIT", sequence: 7, label: "Cancelled" },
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

  for (const field of ["stageIndex", "allowedTransitions", "isInitial", "isTerminal", "workflowGroup", "tone", "workflowAction", "displayOrder"]) {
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
    { code: "PAYMENT_PENDING" },
    {
      $set: { isActive: true, allowedTransitions: [] },
      $pull: { trackingSteps: { flow: { $in: ["ORDER", "SITE_VISIT"] } } },
    },
  );
  await OrderStatus.updateOne(
    { code: "CONFIRMED" },
    { $set: { isActive: false, allowedTransitions: [], trackingSteps: [] } },
  );
  await OrderStatus.updateMany(
    { code: { $ne: "CONFIRMED" } },
    { $pull: { allowedTransitions: "CONFIRMED", trackingSteps: { label: "Confirmed" } } },
  );
  await OrderStatus.updateOne(
    { code: "QUOTED" },
    { $pull: { allowedTransitions: "PAYMENT_PENDING" } },
  );
  const workflowSequences = [
    { code: "ASSIGNED", flow: "ORDER", sequence: 1 },
    { code: "IN_PROGRESS", flow: "ORDER", sequence: 2 },
    { code: "COMPLETED", flow: "ORDER", sequence: 3 },
    { code: "CANCELLED", flow: "ORDER", sequence: 4 },
    { code: "ASSIGNED", flow: "SITE_VISIT", sequence: 3 },
    { code: "IN_PROGRESS", flow: "SITE_VISIT", sequence: 4 },
    { code: "COMPLETED", flow: "SITE_VISIT", sequence: 5 },
    { code: "CANCELLED", flow: "SITE_VISIT", sequence: 6 },
  ];
  await OrderStatus.bulkWrite(
    workflowSequences.map(({ code, flow, sequence }) => ({
      updateOne: {
        filter: { code, trackingSteps: { $elemMatch: { flow } } },
        update: { $set: { "trackingSteps.$[step].sequence": sequence } },
        arrayFilters: [{ "step.flow": flow }],
      },
    })),
    { ordered: false },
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

  // Migrate legacy records once they are encountered so the removed status
  // cannot leave an order without a valid workflow definition.
  const legacyOrders = await Order.find({
    $or: [
      { status: "CONFIRMED" },
      { siteVisitStatus: "CONFIRMED" },
      { "fulfillmentGroups.status": "CONFIRMED" },
    ],
  });
  for (const order of legacyOrders) {
    const hasTechnician = Boolean(
      order.technicianId ||
      (order.fulfillmentGroups || []).some((group) => group.technicianId),
    );
    const isSiteVisit = Boolean(
      order.siteVisitStatus ||
      (order.fulfillmentGroups || []).some((group) => group.type === "SITE_VISIT"),
    );
    const approvedQuote = Boolean(getApprovedSiteVisitQuote(order));
    const fallbackStatus = isSiteVisit
      ? hasTechnician ? "ASSIGNED" : approvedQuote ? "QUOTED" : "SITE_VISIT_PENDING"
      : hasTechnician ? "ASSIGNED" : "PENDING";
    if (order.status === "CONFIRMED") order.status = fallbackStatus;
    if (order.siteVisitStatus === "CONFIRMED") order.siteVisitStatus = fallbackStatus;
    if (Array.isArray(order.fulfillmentGroups)) {
      order.fulfillmentGroups.forEach((group) => {
        if (group.status === "CONFIRMED") {
          group.status = group.technicianId ? "ASSIGNED" : (group.type === "SITE_VISIT" ? (approvedQuote ? "QUOTED" : "SITE_VISIT_PENDING") : "PENDING");
        }
      });
    }
    order.workflowVersion = Number(order.workflowVersion || 0) + 1;
    await order.save({ validateBeforeSave: false });
  }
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
