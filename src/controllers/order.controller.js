const mongoose = require("mongoose");
const Order = require("../models/Order.js");
const Address = require("../models/Address.js");
const Customer = require("../models/Customer.js");
const Product = require("../models/Product.js");
const ProductAttribute = require("../models/ProductAttribute.js");
const ProductVariant = require("../models/ProductVariant.js");
const ProductPricing = require("../models/ProductPricing.js");
const Tax = require("../models/Tax.js");
const TimeSlot = require("../models/TimeSlot.js");
const Technician = require("../models/Technician.js");
const OrderStatus = require("../models/OrderStatus.js");
const Payment = require("../models/Payment.js");
const { ensureDefaultOrderStatuses } = require("./orderStatus.controller.js");
const generateCounter = require("../utils/generateCounter.js");
const { successResponse, errorResponse } = require("../utils/response.js");
const {
  createLegacySiteVisitGroup,
  findFulfillmentGroup,
  shouldMirrorFulfillmentStatus,
} = require("../utils/fulfillmentGroupLookup.js");
const { applySiteVisitQuote } = require("../utils/siteVisitQuote.js");
const {
  getOrderPaidAmount,
  getOrderStatusAfterPaymentGuard,
  hasOutstandingOrderPayment,
  isSiteVisitOrder,
} = require("../utils/orderPaymentState.js");
const {
  getSiteVisitStatusForPaymentState,
  getSiteVisitPaymentStatus,
} = require("../utils/siteVisitPaymentState.js");
const {
  groupOrderBuckets,
  allocateCheckoutPayment,
  hasStandaloneSiteVisitConflict,
} = require("../utils/checkoutOrderGroups.js");
const {
  ORDER_DURATION_MINUTES,
  collectBookedIntervals,
  dateKey,
  getOrderScheduleType,
  getConflictingBookings,
  isValidOrderInterval,
} = require("../utils/orderSchedule.js");

const money = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const checkoutError = (message) => Object.assign(new Error(message), { statusCode: 400 });
const normalizeGroupKey = (value) => String(value || "").trim().toUpperCase();

const getFulfillmentStatus = (order, group) => {
  const storedStatus = String(group.status || "").toUpperCase();
  if (storedStatus && storedStatus !== "SCHEDULED") return storedStatus;
  if (group.type === "SITE_VISIT") {
    const siteVisitStatus = String(order.siteVisitStatus || "").toUpperCase();
    if (["PENDING", "SCHEDULED"].includes(siteVisitStatus)) return "SITE_VISIT_PENDING";
    if (siteVisitStatus) return siteVisitStatus;
    return order.status || "SITE_VISIT_PENDING";
  }
  return order.status || "PENDING";
};

const getOverallFulfillmentStatus = (order) => {
  const statuses = order.fulfillmentGroups.map((group) => getFulfillmentStatus(order, group));
  const activeStatuses = statuses.filter((status) => status !== "CANCELLED");
  if (!activeStatuses.length) return "CANCELLED";
  if (activeStatuses.every((status) => status === "COMPLETED")) return "COMPLETED";
  const stage = {
    DRAFT: 0,
    PENDING: 1,
    SITE_VISIT_PENDING: 2,
    QUOTED: 3,
    CONFIRMED: 4,
    ASSIGNED: 5,
    IN_PROGRESS: 6,
    COMPLETED: 7,
  };
  return activeStatuses.reduce((earliest, status) =>
    (stage[status] ?? stage.PENDING) < (stage[earliest] ?? stage.PENDING) ? status : earliest,
  );
};

const reconcileOrderPaymentState = async (order, payments = null) => {
  const isSiteVisit = isSiteVisitOrder(order);
  const paidRows = payments || await Payment.find({ orderId: order._id }).lean();
  const paidAmount = money(paidRows.reduce((sum, payment) => sum + Number(payment.amount || 0), 0));
  const totalAmount = Number(order?.totalAmount || 0);
  if (!isSiteVisit) {
    const reconciledPaidAmount = money(getOrderPaidAmount(order, paidRows));
    if (
      hasOutstandingOrderPayment(order, paidRows) &&
      String(order.status || "").toUpperCase() === "COMPLETED"
    ) {
      const now = new Date();
      const pendingUpdates = {
        status: "PAYMENT_PENDING",
        paymentStatus: "PENDING",
        amountReceived: reconciledPaidAmount,
        paidAmount: reconciledPaidAmount,
        balanceAmount: Math.max(0, totalAmount - reconciledPaidAmount),
        deliveredAt: order.deliveredAt || now,
      };
      await Order.findByIdAndUpdate(order._id, {
        $set: pendingUpdates,
        $push: {
          statusHistory: {
            status: "PAYMENT_PENDING",
            changedAt: now,
            note: "Fulfillment completed; payment is pending.",
          },
        },
      });
      Object.assign(order, pendingUpdates);
    }
    return { ...order, paidAmount: reconciledPaidAmount };
  }
  if (totalAmount <= 0) return { ...order, paidAmount };

  const hasQuote = Number(order?.siteVisitReport?.quotedAmount || 0) > 0;
  const currentStatus = String(order.status || "").toUpperCase();
  const nextStatus = getSiteVisitStatusForPaymentState({
    status: currentStatus,
    paidAmount,
    totalAmount,
    hasQuote,
  });
  const nextPaymentStatus = getSiteVisitPaymentStatus({
    paidAmount,
    totalAmount,
    currentStatus: order.paymentStatus,
  });
  const nextGroups = (order.fulfillmentGroups || []).map((group) =>
    group.type === "SITE_VISIT" && ["CONFIRMED", "PAYMENT_PENDING"].includes(nextStatus)
      ? { ...group, status: nextStatus }
      : group,
  );
  if (nextStatus !== currentStatus || nextPaymentStatus !== order.paymentStatus || paidAmount !== Number(order.paidAmount || 0)) {
    await Order.findByIdAndUpdate(order._id, {
      $set: {
        status: nextStatus,
        siteVisitStatus: nextStatus || order.siteVisitStatus,
        paymentStatus: nextPaymentStatus,
        amountReceived: paidAmount,
        paidAmount,
        balanceAmount: Math.max(0, totalAmount - paidAmount),
        fulfillmentGroups: nextGroups,
      },
    });
    order.status = nextStatus;
    order.siteVisitStatus = nextStatus || order.siteVisitStatus;
    order.paymentStatus = nextPaymentStatus;
    order.amountReceived = paidAmount;
    order.paidAmount = paidAmount;
    order.balanceAmount = Math.max(0, totalAmount - paidAmount);
    order.fulfillmentGroups = nextGroups;
  }
  return { ...order, paidAmount };
};

const resolveRefundStatus = (order) => {
  const savedStatus = String(order?.refundStatus || "").toUpperCase();
  if (savedStatus) return savedStatus;
  const paidAmount = Number(order?.paidAmount ?? order?.amountReceived ?? 0);
  return String(order?.status || "").toUpperCase() === "CANCELLED" && paidAmount > 0
    ? "PENDING"
    : null;
};

const getOrdersForScheduleDate = async (date, session, excludedOrderId) => {
  const day = dateKey(date);
  if (!day) throw checkoutError("A valid schedule date is required.");
  const startOfDay = new Date(`${day}T00:00:00.000Z`);
  const endOfDay = new Date(`${day}T23:59:59.999Z`);
  const query = {
    status: { $ne: "CANCELLED" },
    $or: [
      { preferredDeliveryDate: { $gte: startOfDay, $lte: endOfDay } },
      { siteVisitDate: { $gte: startOfDay, $lte: endOfDay } },
      { installationDate: { $gte: startOfDay, $lte: endOfDay } },
      { "fulfillmentGroups.date": { $gte: startOfDay, $lte: endOfDay } },
    ],
  };
  if (excludedOrderId) query._id = { $ne: excludedOrderId };

  let request = Order.find(query)
    .select("preferredDeliveryDate preferredTimeSlotId preferredStartTime preferredEndTime siteVisitDate siteVisitTimeSlotId siteVisitStartTime siteVisitEndTime installationDate installationTimeSlotId installationStartTime installationEndTime fulfillmentGroups")
    .lean();
  if (session) request = request.session(session);
  return request;
};

const assertScheduleAvailable = async ({ date, timeSlotId, startTime, endTime, session, excludedOrderId }) => {
  const orders = await getOrdersForScheduleDate(date, session, excludedOrderId);
  const bookings = collectBookedIntervals(orders, dateKey(date));
  if (getConflictingBookings(bookings, timeSlotId, startTime, endTime).length) {
    throw checkoutError("The selected time slot has just been booked. Choose another slot.");
  }
};

const createOrderCheckout = async (req, res) => {
  const { customer: customerInput, address: addressInput, items, scheduleGroups } = req.body;
  if (!customerInput || !addressInput || !Array.isArray(items) || !items.length || !Array.isArray(scheduleGroups)) {
    return errorResponse(res, "Customer, address, products, and schedules are required.", 400);
  }

  const session = await mongoose.startSession();
  let createdOrders = [];
  let checkoutGroupId;
  try {
    await ensureDefaultOrderStatuses();
    await session.withTransaction(async () => {
      createdOrders = [];
      checkoutGroupId = new mongoose.Types.ObjectId();
      let customer;
      if (customerInput.customerId) {
        if (!mongoose.isValidObjectId(customerInput.customerId)) throw checkoutError("Invalid customer.");
        customer = await Customer.findById(customerInput.customerId).session(session);
        if (!customer || customer.isActive === false) throw checkoutError("Customer was not found or is inactive.");
      } else {
        const customerCode = await generateCounter("customer", "CUS", { session });
        [customer] = await Customer.create([{
          fullName: customerInput.fullName,
          mobile: customerInput.mobile,
          alternateMobile: customerInput.alternateMobile,
          email: customerInput.email,
          notes: customerInput.notes,
          customerCode,
          createdBy: req.user?.userId || null,
        }], { session });
      }

      let address;
      if (addressInput.addressId) {
        if (!mongoose.isValidObjectId(addressInput.addressId)) throw checkoutError("Invalid address.");
        address = await Address.findOne({
          _id: addressInput.addressId,
          customer: customer._id,
          isActive: { $ne: false },
        }).session(session);
        if (!address) throw checkoutError("Address does not belong to this customer or is inactive.");
      } else {
        [address] = await Address.create([{
          ...addressInput,
          customer: customer._id,
          createdBy: req.user?.userId || null,
        }], { session });
      }

      const groupsByKey = new Map();
      if (req.body.technicianId && !mongoose.isValidObjectId(req.body.technicianId)) {
        throw checkoutError("Invalid technician.");
      }
      for (const group of scheduleGroups) {
        if (!group?.key || !["DELIVERY", "SITE_VISIT"].includes(group.type) || groupsByKey.has(group.key)) {
          throw checkoutError("Each schedule must have a unique key and a valid type.");
        }
        const technicianId = group.technicianId || req.body.technicianId || null;
        if (technicianId && !mongoose.isValidObjectId(technicianId)) {
          throw checkoutError("Invalid technician.");
        }
        const groupDateKey = dateKey(group.date);
        if (!mongoose.isValidObjectId(group.timeSlotId) || !groupDateKey) {
          throw checkoutError("Each schedule requires a valid date and time slot.");
        }
        const timeSlot = await TimeSlot.findOne({
          _id: group.timeSlotId,
          isActive: { $ne: false },
        }).session(session);
        if (!timeSlot) throw checkoutError("A selected time slot is no longer available.");
        if (!isValidOrderInterval(timeSlot, group.startTime, group.endTime)) {
          throw checkoutError(`Each order schedule must be a ${ORDER_DURATION_MINUTES}-minute interval within its configured time window.`);
        }
        const scheduleDate = new Date(`${groupDateKey}T00:00:00.000Z`);
        await assertScheduleAvailable({
          date: scheduleDate,
          timeSlotId: timeSlot._id,
          startTime: group.startTime,
          endTime: group.endTime,
          session,
        });
        groupsByKey.set(group.key, {
          key: group.key,
          type: group.type,
          date: scheduleDate,
          timeSlotId: timeSlot._id,
          startTime: group.startTime,
          endTime: group.endTime,
          technicianId,
          status: "SCHEDULED",
        });
      }

      const orderItems = [];
      const selectedProducts = [];
      const requiredSkillIdsByGroup = new Map();

      for (const inputItem of items) {
        const quantity = Number(inputItem.quantity);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
          throw checkoutError("Product quantity must be an integer between 1 and 10.");
        }
        if (
          !mongoose.isValidObjectId(inputItem.productId) ||
          (inputItem.variantId && !mongoose.isValidObjectId(inputItem.variantId))
        ) {
          throw checkoutError("Each product requires a valid product and, when selected, a valid variant.");
        }

        const product = await Product.findOne({
          _id: inputItem.productId,
          isActive: { $ne: false },
        }).session(session);
        if (!product) throw checkoutError("A selected product or variant is unavailable.");
        selectedProducts.push(product);
        if (product.requiresSiteVisit && quantity !== 1) {
          throw checkoutError("A product that requires a site visit must have a quantity of 1.");
        }

        const variant = inputItem.variantId
          ? await ProductVariant.findOne({
              _id: inputItem.variantId,
              productId: inputItem.productId,
              isActive: { $ne: false },
            }).session(session)
          : null;
        if (inputItem.variantId && !variant) {
          throw checkoutError("A selected product or variant is unavailable.");
        }
        if (!variant) {
          const [hasActiveAttributes, hasActiveVariants] = await Promise.all([
            ProductAttribute.exists({ productId: product._id, isActive: { $ne: false } }).session(session),
            ProductVariant.exists({ productId: product._id, isActive: { $ne: false } }).session(session),
          ]);
          if (!product.requiresSiteVisit || hasActiveAttributes || hasActiveVariants) {
            throw checkoutError("Select an active variant for this product.");
          }
        }
        const expectedGroupType = product.requiresSiteVisit ? "SITE_VISIT" : "DELIVERY";
        const group = groupsByKey.get(inputItem.scheduleGroupKey);
        if (!group || group.type !== expectedGroupType) {
          throw checkoutError(`The ${product.productName} item needs a ${expectedGroupType.toLowerCase().replace("_", " ")} schedule.`);
        }
        const groupRequiredSkills = requiredSkillIdsByGroup.get(group.key) || new Set();
        for (const skillId of variant?.skillIds || []) {
          groupRequiredSkills.add(String(skillId?._id || skillId));
        }
        requiredSkillIdsByGroup.set(group.key, groupRequiredSkills);
        const pricing = product.requiresSiteVisit
          ? null
          : await ProductPricing.findOne({
              productVariantId: variant._id,
              isActive: { $ne: false },
            }).sort({ createdAt: -1 }).session(session);

        let unitPrice = 0;
        let lineTax = 0;
        const pricePending = Boolean(product.requiresSiteVisit);
        if (!pricing && !pricePending) {
          throw checkoutError(`No active price is configured for ${product.productName}.`);
        }
        if (pricing) {
          unitPrice = money(pricing.price);
          const tax = pricing.taxId
            ? await Tax.findOne({ _id: pricing.taxId, isActive: { $ne: false } }).session(session)
            : null;
          if (pricing.taxId && !tax) throw checkoutError(`Tax configuration for ${product.productName} is unavailable.`);
          const taxRate = Number(tax?.cgstRate || 0) + Number(tax?.sgstRate || 0);
          lineTax = money(unitPrice * quantity * taxRate / 100);
        }

        const lineSubtotal = money(unitPrice * quantity);
        orderItems.push({
          productId: product._id,
          ...(variant ? { variantId: variant._id } : {}),
          scheduleGroupKey: group.key,
          quantity,
          unitPrice,
          taxAmount: lineTax,
          totalAmount: money(lineSubtotal + lineTax),
          pricePending,
        });
      }

      if (hasStandaloneSiteVisitConflict(selectedProducts)) {
        throw checkoutError("This product requires a site visit and must be processed as a separate order.");
      }

      if (groupsByKey.size !== new Set(orderItems.map((item) => item.scheduleGroupKey)).size) {
        throw checkoutError("Remove schedules that are not assigned to a cart item.");
      }

      const deliveryGroup = [...groupsByKey.values()].find((group) => group.type === "DELIVERY");
      const siteVisitGroup = [...groupsByKey.values()].find((group) => group.type === "SITE_VISIT");

      for (const group of groupsByKey.values()) {
        if (!group.technicianId) continue;
        const tech = await Technician.findById(group.technicianId).session(session);
        if (!tech || tech.isActive === false) throw checkoutError("Selected technician was not found or is inactive.");
        if (tech.isAvailable === false) throw checkoutError(`${tech.name} is currently unavailable.`);
        const technicianSkills = new Set((tech.skillIds || []).map((skillId) => String(skillId?._id || skillId)));
        const requiredSkillIds = requiredSkillIdsByGroup.get(group.key) || new Set();
        if ([...requiredSkillIds].some((skillId) => !technicianSkills.has(skillId))) {
          const scheduleLabel = group.type === "SITE_VISIT" ? "site visit" : "delivery";
          throw checkoutError(`${tech.name} does not have all skills required for this ${scheduleLabel}.`);
        }
        group.technicianId = tech._id;
      }

      const ordersByType = groupOrderBuckets(groupsByKey, orderItems);

      const requestedDiscount = money(Number(req.body.discountAmount) || 0);
      const initialAmount = money(Number(req.body.amountReceived) || 0);
      const pricedCheckoutTotal = money(
        ordersByType.reduce((sum, bucket) => sum + bucket.subtotal + bucket.taxAmount, 0),
      );
      if (requestedDiscount < 0 || requestedDiscount > pricedCheckoutTotal) {
        throw checkoutError("Discount cannot exceed the priced order total.");
      }
      const checkoutTotal = money(pricedCheckoutTotal - requestedDiscount);
      if (initialAmount < 0 || initialAmount > checkoutTotal) {
        throw checkoutError("Initial payment cannot exceed the priced order total.");
      }

      const pricedBuckets = ordersByType.filter((bucket) => bucket.subtotal + bucket.taxAmount > 0);
      const discountByType = new Map();
      let remainingDiscount = requestedDiscount;
      pricedBuckets.forEach((bucket, index) => {
        const bucketTotal = bucket.subtotal + bucket.taxAmount;
        const discountForBucket = index === pricedBuckets.length - 1
          ? remainingDiscount
          : Math.min(remainingDiscount, money((requestedDiscount * bucketTotal) / pricedCheckoutTotal));
        discountByType.set(bucket.type, money(discountForBucket));
        remainingDiscount = money(remainingDiscount - discountForBucket);
      });

      const initialPaymentByType = allocateCheckoutPayment(ordersByType, initialAmount);
      for (const bucket of ordersByType) {
        const uniqueAssignedTechnicians = new Map(
          bucket.groups
            .filter((group) => group.technicianId)
            .map((group) => [String(group.technicianId), group.technicianId]),
        );
        const technicianId = uniqueAssignedTechnicians.size === 1
          ? [...uniqueAssignedTechnicians.values()][0]
          : null;
        const hasTechnicianAssignment = uniqueAssignedTechnicians.size > 0;
        const initialStatusCode = bucket.type === "SITE_VISIT"
          ? "SITE_VISIT_PENDING"
          : hasTechnicianAssignment
            ? "ASSIGNED"
            : "PENDING";
        const initialStatusRecord = await OrderStatus.findOne({
          code: initialStatusCode,
          isActive: { $ne: false },
        }).session(session);
        if (!initialStatusRecord) {
          throw checkoutError(`Order status "${initialStatusCode}" is not configured.`);
        }
        const initialStatus = initialStatusRecord.code;
        const orderNumber = await generateCounter("order", "ORD", { session });
        const now = new Date();
        const persistedGroups = bucket.groups.map((group) => {
          const groupStatus = group.type === "SITE_VISIT"
            ? "SITE_VISIT_PENDING"
            : group.technicianId
              ? "ASSIGNED"
              : "PENDING";
          return {
            ...group,
            status: groupStatus,
            statusHistory: [{
              status: groupStatus,
              changedAt: now,
              changedBy: req.user?.userId || null,
              note: group.technicianId ? "Order placed and technician assigned" : "Order placed",
            }],
          };
        });
        const subtotal = bucket.subtotal;
        const taxAmount = bucket.taxAmount;
        const discountAmount = discountByType.get(bucket.type) || 0;
        const totalAmount = money(subtotal + taxAmount - discountAmount);
        const paidForOrder = initialPaymentByType.get(bucket.type) || 0;
        const [createdOrder] = await Order.create([{
          orderNumber,
          checkoutGroupId,
          customerId: customer._id,
          addressId: address._id,
          technicianId,
          items: bucket.items,
          fulfillmentGroups: persistedGroups,
          subtotal,
          taxAmount,
          discountAmount,
          totalAmount,
          preferredDeliveryDate: deliveryGroup?.date && bucket.type === "DELIVERY" ? deliveryGroup.date : null,
          preferredTimeSlotId: bucket.type === "DELIVERY" ? deliveryGroup?.timeSlotId : undefined,
          preferredStartTime: bucket.type === "DELIVERY" ? deliveryGroup?.startTime || null : null,
          preferredEndTime: bucket.type === "DELIVERY" ? deliveryGroup?.endTime || null : null,
          requiresSiteVisit: bucket.type === "SITE_VISIT",
          siteVisitDate: bucket.type === "SITE_VISIT" ? siteVisitGroup?.date || null : null,
          siteVisitTimeSlotId: bucket.type === "SITE_VISIT" ? siteVisitGroup?.timeSlotId : undefined,
          siteVisitStartTime: bucket.type === "SITE_VISIT" ? siteVisitGroup?.startTime || null : null,
          siteVisitEndTime: bucket.type === "SITE_VISIT" ? siteVisitGroup?.endTime || null : null,
          siteVisitStatus: bucket.type === "SITE_VISIT" ? "PENDING" : null,
          status: initialStatus,
          statusHistory: [{
            status: initialStatus,
            changedAt: now,
            changedBy: req.user?.userId || null,
            note: hasTechnicianAssignment ? "Order placed and technician assigned" : "Order placed",
          }],
          paymentMethod: req.body.paymentMethod || null,
          paymentStatus: "PENDING",
          amountReceived: 0,
          paidAmount: 0,
          balanceAmount: totalAmount,
          transactionRef: paidForOrder > 0 ? req.body.transactionRef || null : null,
          notes: req.body.notes || null,
          createdBy: req.user?.userId || null,
        }], { session });

        if (paidForOrder > 0) {
          const [initialPayment] = await Payment.create([{
            orderId: createdOrder._id,
            customerId: customer._id,
            paymentMethod: req.body.paymentMethod || "CASH",
            paymentType: paidForOrder >= totalAmount ? "FULL" : "PARTIAL",
            amount: money(paidForOrder),
            installmentNumber: 1,
            transactionReference: req.body.transactionRef || null,
            status: "PAID",
            paidAt: now,
            createdBy: req.user?.userId || null,
            paymentNumber: await generateCounter("payment", "PAY", { session }),
          }], { session });
          const paid = money(initialPayment.amount);
          createdOrder.paymentStatus = paid >= createdOrder.totalAmount ? "PAID" : "PENDING";
          createdOrder.amountReceived = paid;
          createdOrder.paidAmount = paid;
          createdOrder.balanceAmount = Math.max(0, money(createdOrder.totalAmount - paid));
          await createdOrder.save({ session });
        }
        createdOrders.push(createdOrder);
      }
    });

    return successResponse(res, { checkoutGroupId, orders: createdOrders }, "Orders created successfully", 201);
  } catch (error) {
    const statusCode = error.statusCode || (["ValidationError", "CastError"].includes(error.name) ? 400 : 500);
    return errorResponse(res, error.message || "Unable to complete checkout.", statusCode);
  } finally {
    await session.endSession();
  }
};

const createOrder = async (req, res) => {
  try {
    const generatedCode = await generateCounter("order", "ORD");
    const item = await Order.create({
      ...req.body,
      orderNumber: generatedCode,
      createdBy: req.user?.userId || null,
    });
    return successResponse(res, item, "Order created successfully", 201);
  } catch (error) { return errorResponse(res, error.message); }
};

const getOrders = async (req, res) => {
  try {
    const items = await Order.find()
      .populate("customerId", "fullName mobile")
      .sort({ createdAt: -1 })
      .lean();
    const orderIds = items.map((item) => item._id);
    const payments = await Payment.find({ orderId: { $in: orderIds } }).lean();
    const paymentsByOrder = new Map();
    for (const payment of payments) {
      const key = String(payment.orderId);
      if (!paymentsByOrder.has(key)) paymentsByOrder.set(key, []);
      paymentsByOrder.get(key).push(payment);
    }
    const reconciledItems = await Promise.all(
      items.map((item) => reconcileOrderPaymentState(item, paymentsByOrder.get(String(item._id)) || [])),
    );
    return successResponse(
      res,
      reconciledItems.map((item) => ({ ...item, refundStatus: resolveRefundStatus(item) })),
      "Orders fetched successfully",
    );
  } catch (error) { return errorResponse(res, error.message); }
};

const getOrderById = async (req, res) => {
  try {
    const item = await Order.findById(req.params.id)
      .populate("customerId", "fullName mobile email")
      .populate("addressId")
      .populate("technicianId", "name")
      .populate("fulfillmentGroups.technicianId", "name")
      .populate("items.variantId", "skillIds")
      .lean();
    if (!item) return errorResponse(res, "Order not found", 404);
    const payments = await Payment.find({ orderId: item._id }).sort({ installmentNumber: 1, createdAt: 1 }).lean();
    const reconciled = await reconcileOrderPaymentState(item, payments);
    return successResponse(
      res,
      { ...reconciled, refundStatus: resolveRefundStatus(reconciled), payments },
      "Order fetched successfully",
    );
  } catch (error) { return errorResponse(res, error.message); }
};

const updateOrder = async (req, res) => {
  try {
    const existing = await Order.findById(req.params.id);
    if (!existing) return errorResponse(res, "Order not found", 404);

    const updatePayload = { ...req.body, updatedBy: req.user?.userId || null };
    const scheduleFields = ["date", "timeSlotId", "startTime", "endTime"];
    if (scheduleFields.some((field) => req.body[field] !== undefined)) {
      if (scheduleFields.some((field) => !req.body[field])) {
        return errorResponse(res, "A schedule requires a date, time slot, start time, and end time.", 400);
      }
      if (!mongoose.isValidObjectId(req.body.timeSlotId) || !dateKey(req.body.date)) {
        return errorResponse(res, "A valid schedule date and time slot are required.", 400);
      }

      const timeSlot = await TimeSlot.findOne({
        _id: req.body.timeSlotId,
        isActive: { $ne: false },
      }).lean();
      if (!timeSlot) return errorResponse(res, "The selected time slot is no longer available.", 400);
      if (!isValidOrderInterval(timeSlot, req.body.startTime, req.body.endTime)) {
        return errorResponse(res, "Order schedules must be 120-minute intervals within the configured time window.", 400);
      }

      const scheduleDate = new Date(`${dateKey(req.body.date)}T00:00:00.000Z`);
      await assertScheduleAvailable({
        date: scheduleDate,
        timeSlotId: timeSlot._id,
        startTime: req.body.startTime,
        endTime: req.body.endTime,
        excludedOrderId: existing._id,
      });

      const scheduleType = getOrderScheduleType(existing);
      const fulfillmentGroups = (existing.fulfillmentGroups || [])
        .filter((group) => scheduleType !== "SITE_VISIT" || group.type !== "DELIVERY")
        .map((group) => (typeof group.toObject === "function" ? group.toObject() : { ...group }));
      const currentVisitStatus = [
        existing.siteVisitStatus,
        fulfillmentGroups.find((entry) => entry.type === "SITE_VISIT")?.status,
      ].find(
        (status) =>
          status &&
          !["PENDING", "SCHEDULED", "SITE_VISIT_PENDING"].includes(String(status).toUpperCase()),
      );
      const nextSiteVisitStatus = currentVisitStatus || "SCHEDULED";
      let group = fulfillmentGroups.find((entry) => entry.type === scheduleType);
      if (!group) {
        group = {
          key: existing.items?.find((item) => item.scheduleGroupKey)?.scheduleGroupKey || scheduleType,
          type: scheduleType,
          status: "SCHEDULED",
        };
        fulfillmentGroups.push(group);
      }
      Object.assign(group, {
        date: scheduleDate,
        timeSlotId: timeSlot._id,
        startTime: req.body.startTime,
        endTime: req.body.endTime,
        status: "SCHEDULED",
      });

      updatePayload.fulfillmentGroups = fulfillmentGroups;
      if (scheduleType === "SITE_VISIT") {
        Object.assign(updatePayload, {
          siteVisitDate: scheduleDate,
          siteVisitTimeSlotId: timeSlot._id,
          siteVisitStartTime: req.body.startTime,
          siteVisitEndTime: req.body.endTime,
          siteVisitStatus: nextSiteVisitStatus,
        });
      } else {
        Object.assign(updatePayload, {
          preferredDeliveryDate: scheduleDate,
          preferredTimeSlotId: timeSlot._id,
          preferredStartTime: req.body.startTime,
          preferredEndTime: req.body.endTime,
          installationDate: scheduleDate,
          installationTimeSlotId: timeSlot._id,
          installationStartTime: req.body.startTime,
          installationEndTime: req.body.endTime,
        });
      }
      for (const field of scheduleFields) delete updatePayload[field];
      delete updatePayload.slotKey;
    }

    const requestedStatus = String(req.body.status || "").trim().toUpperCase();
    if (requestedStatus && requestedStatus !== String(existing.status || "").toUpperCase()) {
      await ensureDefaultOrderStatuses();
      const payments = ["COMPLETED", "CANCELLED"].includes(requestedStatus)
        ? await Payment.find({ orderId: existing._id }).lean()
        : [];
      const paymentGuardedStatus = getOrderStatusAfterPaymentGuard(existing, requestedStatus, payments);
      const isPaymentBlockedCompletion =
        requestedStatus === "COMPLETED" && paymentGuardedStatus === "PAYMENT_PENDING";
      const shouldRecordBlockedCompletion =
        isPaymentBlockedCompletion &&
        (
          String(existing.status || "").toUpperCase() !== "PAYMENT_PENDING" ||
          !existing.deliveredAt
        );
      const [currentStatusDoc, targetStatusDoc] = await Promise.all([
        existing.status ? OrderStatus.findOne({ code: existing.status, isActive: { $ne: false } }).lean() : null,
        OrderStatus.findOne({ code: requestedStatus, isActive: { $ne: false } }).lean(),
      ]);
      if (!targetStatusDoc) {
        return errorResponse(res, `Invalid order status: ${requestedStatus}`, 400);
      }
      if (
        !isPaymentBlockedCompletion &&
        currentStatusDoc &&
        Array.isArray(currentStatusDoc.allowedTransitions) &&
        currentStatusDoc.allowedTransitions.length > 0 &&
        !currentStatusDoc.allowedTransitions.includes(requestedStatus)
      ) {
        return errorResponse(
          res,
          `Cannot transition order from ${existing.status} to ${requestedStatus}`,
          400
        );
      }

      updatePayload.status = paymentGuardedStatus;
      if (requestedStatus === "COMPLETED" && !existing.deliveredAt) {
        updatePayload.deliveredAt = new Date();
      }
      if (isPaymentBlockedCompletion) {
        const paidAmount = money(getOrderPaidAmount(existing, payments));
        updatePayload.paymentStatus = "PENDING";
        updatePayload.amountReceived = paidAmount;
        updatePayload.paidAmount = paidAmount;
        updatePayload.balanceAmount = Math.max(0, Number(existing.totalAmount || 0) - paidAmount);
      }
      if (requestedStatus === "CANCELLED" && getOrderPaidAmount(existing, payments) > 0) {
        updatePayload.refundStatus = existing.refundStatus || "PENDING";
      }
      if (
        paymentGuardedStatus !== String(existing.status || "").toUpperCase() ||
        shouldRecordBlockedCompletion
      ) {
        updatePayload.$push = {
          statusHistory: {
            status: paymentGuardedStatus,
            changedAt: new Date(),
            changedBy: req.user?.userId || null,
            note: isPaymentBlockedCompletion
              ? "Fulfillment completed; payment is pending."
              : req.body.note || req.body.cancelReason || null,
          },
        };
      }
    }

    const { $push, ...setFields } = updatePayload;
    const mongoUpdate = $push ? { $set: setFields, $push } : { $set: setFields };
    const item = await Order.findByIdAndUpdate(req.params.id, mongoUpdate, { new: true, runValidators: true });
    return successResponse(res, item, "Order updated successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const updateSiteVisitQuote = async (req, res) => {
  try {
    await ensureDefaultOrderStatuses();
    const order = await Order.findById(req.params.id);
    if (!order) return errorResponse(res, "Order not found", 404);
    applySiteVisitQuote(order, req.body?.quotedAmount);
    const paidAmount = Number(order.paidAmount ?? order.amountReceived ?? 0);
    const previousStatus = String(order.status || "").toUpperCase();
    const paymentPending = paidAmount + 0.01 < Number(order.totalAmount || 0);
    if (paymentPending) {
      order.status = "PAYMENT_PENDING";
      order.siteVisitStatus = "PAYMENT_PENDING";
      if (previousStatus !== "PAYMENT_PENDING") {
        if (!Array.isArray(order.statusHistory)) order.statusHistory = [];
        order.statusHistory.push({
          status: "PAYMENT_PENDING",
          changedAt: new Date(),
          changedBy: req.user?.userId || null,
          note: "Site-visit quote recorded; payment is pending.",
        });
      }
    }
    order.updatedBy = req.user?.userId || null;
    const hasPersistedGroups = Array.isArray(order.fulfillmentGroups) && order.fulfillmentGroups.length > 0;
    await order.save({ validateBeforeSave: hasPersistedGroups });
    return successResponse(res, order, "Site-visit quote saved successfully");
  } catch (error) {
    return errorResponse(res, error.message, error.statusCode || 500);
  }
};

const updateFulfillmentGroup = async (req, res, existingOrder = null) => {
  try {
    const groupKey = req.params.groupKey || req.body.groupKey;
    const { technicianId } = req.body;
    const requestedStatus = req.body.status ? String(req.body.status).trim().toUpperCase() : null;
    if (!groupKey || (technicianId !== undefined && !mongoose.isValidObjectId(technicianId))) {
      return errorResponse(res, "A valid fulfillment group and technician are required.", 400);
    }
    if (technicianId === undefined && !requestedStatus) {
      return errorResponse(res, "Provide a technician assignment or fulfillment status.", 400);
    }

    await ensureDefaultOrderStatuses();
    // Express passes `next` as the third handler argument. Only reuse the
    // optional order when the caller supplied an actual Mongoose document.
    const order = existingOrder && typeof existingOrder.save === "function"
      ? existingOrder
      : await Order.findById(req.params.id);
    if (!order) return errorResponse(res, "Order not found", 404);
    const fulfillmentGroups = Array.isArray(order.fulfillmentGroups) ? order.fulfillmentGroups : [];
    const hadPersistedFulfillmentGroups = fulfillmentGroups.length > 0;
    let group = findFulfillmentGroup(fulfillmentGroups, groupKey, req.body.groupType);
    const requestedGroupType = normalizeGroupKey(req.body.groupType || groupKey);
    let isLegacySiteVisitGroup = false;
    if (!group && requestedGroupType === "SITE_VISIT") {
      group = createLegacySiteVisitGroup(order, requestedGroupType);
      if (!group) {
        isLegacySiteVisitGroup = true;
        group = {
          key: "SITE_VISIT",
          type: "SITE_VISIT",
          status: order.siteVisitStatus || order.status || "SITE_VISIT_PENDING",
          technicianId: order.technicianId || null,
          statusHistory: [],
        };
      }
    }
    if (!group) return errorResponse(res, "Fulfillment group was not found.", 404);
    const groupScheduleKeys = new Set(
      [group.key, group.type, groupKey, req.body.groupType].map(normalizeGroupKey).filter(Boolean),
    );
    if (!group.key) group.key = group.type;

    let technician = null;
    if (technicianId !== undefined) {
      technician = await Technician.findById(technicianId).lean();
      if (!technician || technician.isActive === false) {
        return errorResponse(res, "Technician was not found or is inactive", 400);
      }
      if (technician.isAvailable === false) {
        return errorResponse(res, `${technician.name} is currently unavailable and cannot be assigned`, 400);
      }

      const variantIds = (order.items || [])
        .filter(
          (item) =>
            (isLegacySiteVisitGroup ||
              groupScheduleKeys.has(normalizeGroupKey(item.scheduleGroupKey))) &&
            item.variantId,
        )
        .map((item) => item.variantId);
      const variants = variantIds.length
        ? await ProductVariant.find({ _id: { $in: variantIds } }).select("skillIds").lean()
        : [];
      const requiredSkills = new Set(
        variants.flatMap((variant) => (variant.skillIds || []).map((skillId) => String(skillId?._id || skillId))),
      );
      const technicianSkills = new Set(
        (technician.skillIds || []).map((skillId) => String(skillId?._id || skillId)),
      );
      if ([...requiredSkills].some((skillId) => !technicianSkills.has(skillId))) {
        const label = group.type === "SITE_VISIT" ? "site visit" : "delivery";
        return errorResponse(res, `${technician.name} does not have all skills required for this ${label}.`, 400);
      }
    }

    const currentStatusCode = getFulfillmentStatus(order, group);
    let nextStatusCode = requestedStatus || currentStatusCode;

    if (technician && !requestedStatus && group.type !== "SITE_VISIT" && currentStatusCode !== "ASSIGNED") {
      const currentStatus = await OrderStatus.findOne({ code: currentStatusCode, isActive: { $ne: false } }).lean();
      if (currentStatus?.allowedTransitions?.includes("ASSIGNED")) nextStatusCode = "ASSIGNED";
    }

    const [currentStatusRecord, targetStatusRecord] = await Promise.all([
      OrderStatus.findOne({ code: currentStatusCode, isActive: { $ne: false } }).lean(),
      OrderStatus.findOne({ code: nextStatusCode, isActive: { $ne: false } }).lean(),
    ]);
    if (!targetStatusRecord) return errorResponse(res, `Invalid fulfillment status: ${nextStatusCode}`, 400);
    if (
      currentStatusCode !== nextStatusCode &&
      currentStatusRecord &&
      (currentStatusRecord.isTerminal ||
        ((currentStatusRecord.allowedTransitions || []).length > 0 &&
          !currentStatusRecord.allowedTransitions.includes(nextStatusCode)))
    ) {
      return errorResponse(res, `Cannot transition fulfillment from ${currentStatusCode} to ${nextStatusCode}.`, 400);
    }
    if (technician && currentStatusRecord?.isTerminal) {
      return errorResponse(res, "A technician cannot be assigned to a completed or cancelled fulfillment.", 400);
    }
    if (
      ["ASSIGNED", "IN_PROGRESS", "COMPLETED"].includes(nextStatusCode) &&
      !(technician?._id || group.technicianId)
    ) {
      return errorResponse(res, "Assign a technician before advancing this fulfillment status.", 400);
    }
    const paymentRows = nextStatusCode === "COMPLETED"
      ? await Payment.find({ orderId: order._id }).lean()
      : [];
    const now = new Date();
    if (!isLegacySiteVisitGroup) {
      if (technician) group.technicianId = technician._id;
      group.status = nextStatusCode;
      if (!Array.isArray(group.statusHistory)) group.statusHistory = [];
      if (currentStatusCode !== nextStatusCode) {
        group.statusHistory.push({
          status: nextStatusCode,
          changedAt: now,
          changedBy: req.user?.userId || null,
          note: req.body.note || (technician ? `Assigned to ${technician.name}` : null),
        });
      }
    }
    if (isLegacySiteVisitGroup && technician) {
      group.technicianId = technician._id;
      order.technicianId = technician._id;
    }
    if (group.type === "SITE_VISIT") order.siteVisitStatus = nextStatusCode;
    if (shouldMirrorFulfillmentStatus(group.type, fulfillmentGroups.length, isLegacySiteVisitGroup)) {
      const previousOrderStatus = String(order.status || "").toUpperCase();
      const nextOrderStatus = getOrderStatusAfterPaymentGuard(order, nextStatusCode, paymentRows);
      order.status = nextOrderStatus;
      order.technicianId = group.technicianId || null;
      if (nextStatusCode === "COMPLETED" && group.type !== "SITE_VISIT") {
        order.deliveredAt = order.deliveredAt || now;
      }
      if (nextOrderStatus === "PAYMENT_PENDING" && nextStatusCode === "COMPLETED") {
        const paidAmount = money(getOrderPaidAmount(order, paymentRows));
        order.paymentStatus = "PENDING";
        order.amountReceived = paidAmount;
        order.paidAmount = paidAmount;
        order.balanceAmount = Math.max(0, Number(order.totalAmount || 0) - paidAmount);
      }
      if (
        previousOrderStatus !== nextOrderStatus ||
        (nextOrderStatus === "PAYMENT_PENDING" && !order.statusHistory?.some(
          (entry) => entry.status === "PAYMENT_PENDING" && entry.note === "Fulfillment completed; payment is pending.",
        ))
      ) {
        if (!Array.isArray(order.statusHistory)) order.statusHistory = [];
        order.statusHistory.push({
          status: nextOrderStatus,
          changedAt: now,
          changedBy: req.user?.userId || null,
          note: nextOrderStatus === "PAYMENT_PENDING"
            ? "Fulfillment completed; payment is pending."
            : req.body.note || (technician ? `Assigned to ${technician.name}` : null),
        });
      }
    } else if (currentStatusCode !== nextStatusCode) {
      const computedStatus = getOverallFulfillmentStatus(order);
      const overallStatus = getOrderStatusAfterPaymentGuard(order, computedStatus, paymentRows);
      if (computedStatus === "COMPLETED") {
        order.deliveredAt = order.deliveredAt || now;
      }
      if (computedStatus === "COMPLETED" && overallStatus === "PAYMENT_PENDING") {
        const paidAmount = money(getOrderPaidAmount(order, paymentRows));
        order.paymentStatus = "PENDING";
        order.amountReceived = paidAmount;
        order.paidAmount = paidAmount;
        order.balanceAmount = Math.max(0, Number(order.totalAmount || 0) - paidAmount);
      }
      if (overallStatus !== order.status) {
        order.status = overallStatus;
        if (!Array.isArray(order.statusHistory)) order.statusHistory = [];
        order.statusHistory.push({
          status: overallStatus,
          changedAt: now,
          changedBy: req.user?.userId || null,
          note: overallStatus === "PAYMENT_PENDING"
            ? "Fulfillment completed; payment is pending."
            : `Overall status updated after ${group.type.toLowerCase().replace("_", " ")} status changed.`,
        });
      }
    }
    order.updatedBy = req.user?.userId || null;
    // Older site-visit orders may not satisfy newer required fulfillment-group
    // fields. Save their status/technician changes without revalidating the
    // entire legacy document.
    await order.save({ validateBeforeSave: hadPersistedFulfillmentGroups });
    return successResponse(res, order, "Fulfillment group updated successfully");
  } catch (error) {
    return errorResponse(res, error.message);
  }
};

const assignTechnician = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) return errorResponse(res, "Order not found", 404);
    const fulfillmentGroups = Array.isArray(order.fulfillmentGroups) ? order.fulfillmentGroups : [];
    if (fulfillmentGroups.length > 1) {
      return errorResponse(res, "Specify a fulfillment group when assigning a technician to a multi-group order.", 400);
    }
    if (fulfillmentGroups.length === 1) {
      req.body.groupKey = fulfillmentGroups[0].key || fulfillmentGroups[0].type;
      return updateFulfillmentGroup(req, res, order);
    }

    const { technicianId } = req.body;
    if (!technicianId || !mongoose.isValidObjectId(technicianId)) {
      return errorResponse(res, "Valid technician is required", 400);
    }
    const technician = await Technician.findById(technicianId).lean();
    if (!technician || technician.isActive === false) {
      return errorResponse(res, "Technician was not found or is inactive", 400);
    }
    if (technician.isAvailable === false) {
      return errorResponse(res, `${technician.name} is currently unavailable and cannot be assigned`, 400);
    }
    await ensureDefaultOrderStatuses();
    const [currentStatus, assignedStatus] = await Promise.all([
      order.status
        ? OrderStatus.findOne({ code: order.status, isActive: { $ne: false } }).lean()
        : Promise.resolve(null),
      OrderStatus.findOne({ code: "ASSIGNED", isActive: { $ne: false } }).lean(),
    ]);
    const canTransitionToAssigned =
      assignedStatus &&
      order.status !== assignedStatus.code &&
      (!currentStatus || (currentStatus.allowedTransitions || []).includes(assignedStatus.code));
    if (canTransitionToAssigned) {
      order.status = assignedStatus.code;
      if (!Array.isArray(order.statusHistory)) order.statusHistory = [];
      order.statusHistory.push({
        status: assignedStatus.code,
        changedAt: new Date(),
        changedBy: req.user?.userId || null,
        note: `Assigned to ${technician.name}`,
      });
    }
    order.technicianId = technician._id;
    order.updatedBy = req.user?.userId || null;
    await order.save();
    return successResponse(res, order, "Technician assigned successfully");
  } catch (error) {
    return errorResponse(res, error.message);
  }
};

const deleteOrder = async (req, res) => {
  try {
    const item = await Order.findByIdAndUpdate(req.params.id, { isActive: false, updatedBy: req.user?.userId || null }, { new: true });
    if (!item) return errorResponse(res, "Order not found", 404);
    return successResponse(res, item, "Order deleted successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

module.exports = {
  createOrder,
  createOrderCheckout,
  getOrders,
  getOrderById,
  updateOrder,
  updateSiteVisitQuote,
  assignTechnician,
  updateFulfillmentGroup,
  deleteOrder,
};

