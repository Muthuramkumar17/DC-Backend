const mongoose = require("mongoose");
const Order = require("../models/Order.js");
const Address = require("../models/Address.js");
const Customer = require("../models/Customer.js");
const Product = require("../models/Product.js");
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
  ORDER_DURATION_MINUTES,
  collectBookedIntervals,
  dateKey,
  getConflictingBookings,
  isValidOrderInterval,
} = require("../utils/orderSchedule.js");

const money = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const checkoutError = (message) => Object.assign(new Error(message), { statusCode: 400 });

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
  let createdOrder;
  try {
    await ensureDefaultOrderStatuses();
    await session.withTransaction(async () => {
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
      for (const group of scheduleGroups) {
        if (!group?.key || !["DELIVERY", "SITE_VISIT"].includes(group.type) || groupsByKey.has(group.key)) {
          throw checkoutError("Each schedule must have a unique key and a valid type.");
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
          status: "SCHEDULED",
        });
      }

      let subtotal = 0;
      let taxAmount = 0;
      let hasSiteVisit = false;
      const orderItems = [];
      const requiredSkillIds = new Set();

      for (const inputItem of items) {
        const quantity = Number(inputItem.quantity);
        if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
          throw checkoutError("Product quantity must be an integer between 1 and 10.");
        }
        if (!mongoose.isValidObjectId(inputItem.productId) || !mongoose.isValidObjectId(inputItem.variantId)) {
          throw checkoutError("Each product requires a valid product and variant.");
        }

        const product = await Product.findOne({
          _id: inputItem.productId,
          isActive: { $ne: false },
        }).session(session);
        const variant = await ProductVariant.findOne({
          _id: inputItem.variantId,
          productId: inputItem.productId,
          isActive: { $ne: false },
        }).session(session);
        if (!product || !variant) throw checkoutError("A selected product or variant is unavailable.");
        for (const skillId of variant.skillIds || []) {
          requiredSkillIds.add(String(skillId?._id || skillId));
        }

        const expectedGroupType = product.requiresSiteVisit ? "SITE_VISIT" : "DELIVERY";
        const group = groupsByKey.get(inputItem.scheduleGroupKey);
        if (!group || group.type !== expectedGroupType) {
          throw checkoutError(`The ${product.productName} item needs a ${expectedGroupType.toLowerCase().replace("_", " ")} schedule.`);
        }
        if (group.type === "SITE_VISIT") hasSiteVisit = true;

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
        subtotal = money(subtotal + lineSubtotal);
        taxAmount = money(taxAmount + lineTax);
        orderItems.push({
          productId: product._id,
          variantId: variant._id,
          scheduleGroupKey: group.key,
          quantity,
          unitPrice,
          taxAmount: lineTax,
          totalAmount: money(lineSubtotal + lineTax),
          pricePending,
        });
      }

      if (groupsByKey.size !== new Set(orderItems.map((item) => item.scheduleGroupKey)).size) {
        throw checkoutError("Remove schedules that are not assigned to a cart item.");
      }

      const deliveryGroup = [...groupsByKey.values()].find((group) => group.type === "DELIVERY");
      const siteVisitGroup = [...groupsByKey.values()].find((group) => group.type === "SITE_VISIT");

      let technicianId = null;
      if (req.body.technicianId) {
        if (!mongoose.isValidObjectId(req.body.technicianId)) throw checkoutError("Invalid technician.");
        const tech = await Technician.findById(req.body.technicianId).session(session);
        if (!tech || tech.isActive === false) throw checkoutError("Selected technician was not found or is inactive.");
        if (tech.isAvailable === false) throw checkoutError(`${tech.name} is currently unavailable.`);
        const technicianSkills = new Set((tech.skillIds || []).map((skillId) => String(skillId?._id || skillId)));
        if ([...requiredSkillIds].some((skillId) => !technicianSkills.has(skillId))) {
          throw checkoutError(`${tech.name} does not have all skills required for this order.`);
        }
        technicianId = tech._id;
      }

      const initialStatusCode = technicianId
        ? "ASSIGNED"
        : siteVisitGroup
          ? "SITE_VISIT_PENDING"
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
      [createdOrder] = await Order.create([{
        orderNumber,
        customerId: customer._id,
        addressId: address._id,
        technicianId,
        items: orderItems,
        fulfillmentGroups: [...groupsByKey.values()],
        subtotal,
        taxAmount,
        totalAmount: money(subtotal + taxAmount),
        preferredDeliveryDate: deliveryGroup?.date || null,
        preferredTimeSlotId: deliveryGroup?.timeSlotId,
        preferredStartTime: deliveryGroup?.startTime || null,
        preferredEndTime: deliveryGroup?.endTime || null,
        requiresSiteVisit: Boolean(siteVisitGroup),
        siteVisitDate: siteVisitGroup?.date || null,
        siteVisitTimeSlotId: siteVisitGroup?.timeSlotId,
        siteVisitStartTime: siteVisitGroup?.startTime || null,
        siteVisitEndTime: siteVisitGroup?.endTime || null,
        siteVisitStatus: siteVisitGroup ? "PENDING" : null,
        status: initialStatus,
        statusHistory: [{
          status: initialStatus,
          changedAt: new Date(),
          changedBy: req.user?.userId || null,
          note: technicianId ? "Order placed and technician assigned" : "Order placed",
        }],
        paymentMethod: req.body.paymentMethod || null,
        paymentStatus: "PENDING",
        amountReceived: 0,
        paidAmount: 0,
        balanceAmount: money(subtotal + taxAmount),
        transactionRef: req.body.transactionRef || null,
        notes: req.body.notes || null,
        createdBy: req.user?.userId || null,
      }], { session });
      const initialAmount = Number(req.body.amountReceived) || 0;
      if (initialAmount > 0) {
        if (initialAmount > createdOrder.totalAmount + 0.01) throw checkoutError("Initial payment cannot exceed the order total.");
        const [initialPayment] = await Payment.create([{
          orderId: createdOrder._id,
          customerId: customer._id,
          paymentMethod: req.body.paymentMethod || "CASH",
          paymentType: initialAmount >= createdOrder.totalAmount ? "FULL" : "PARTIAL",
          amount: money(initialAmount),
          installmentNumber: 1,
          transactionReference: req.body.transactionRef || null,
          status: "PAID",
          paidAt: new Date(),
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
    });

    return successResponse(res, createdOrder, "Order checkout created successfully", 201);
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
    const items = await Order.find().sort({ createdAt: -1 }).lean();
    return successResponse(res, items, "Orders fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const getOrderById = async (req, res) => {
  try {
    const item = await Order.findById(req.params.id).lean();
    if (!item) return errorResponse(res, "Order not found", 404);
    const payments = await Payment.find({ orderId: item._id }).sort({ installmentNumber: 1, createdAt: 1 }).lean();
    return successResponse(res, { ...item, payments, paidAmount: payments.reduce((sum, p) => sum + Number(p.amount || 0), 0) }, "Order fetched successfully");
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

      const scheduleType =
        existing.status === "DRAFT" && existing.requiresSiteVisit ? "SITE_VISIT" : "DELIVERY";
      const fulfillmentGroups = existing.fulfillmentGroups.map((group) =>
        typeof group.toObject === "function" ? group.toObject() : { ...group },
      );
      let group = fulfillmentGroups.find((entry) => entry.type === scheduleType);
      if (!group) {
        group = {
          key: existing.items.find((item) => item.scheduleGroupKey)?.scheduleGroupKey || scheduleType,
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
          siteVisitStatus: "SCHEDULED",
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

    if (req.body.status && req.body.status !== existing.status) {
      await ensureDefaultOrderStatuses();
      const [currentStatusDoc, targetStatusDoc] = await Promise.all([
        existing.status ? OrderStatus.findOne({ code: existing.status, isActive: { $ne: false } }).lean() : null,
        OrderStatus.findOne({ code: req.body.status, isActive: { $ne: false } }).lean(),
      ]);
      if (!targetStatusDoc) {
        return errorResponse(res, `Invalid order status: ${req.body.status}`, 400);
      }
      if (
        currentStatusDoc &&
        Array.isArray(currentStatusDoc.allowedTransitions) &&
        currentStatusDoc.allowedTransitions.length > 0 &&
        !currentStatusDoc.allowedTransitions.includes(req.body.status)
      ) {
        return errorResponse(
          res,
          `Cannot transition order from ${existing.status} to ${req.body.status}`,
          400
        );
      }

      if (req.body.status === "COMPLETED" && !existing.deliveredAt) {
        updatePayload.deliveredAt = new Date();
      }
      updatePayload.$push = {
        statusHistory: {
          status: req.body.status,
          changedAt: new Date(),
          changedBy: req.user?.userId || null,
          note: req.body.note || req.body.cancelReason || null,
        },
      };
    }

    const { $push, ...setFields } = updatePayload;
    const mongoUpdate = $push ? { $set: setFields, $push } : { $set: setFields };
    const item = await Order.findByIdAndUpdate(req.params.id, mongoUpdate, { new: true, runValidators: true });
    return successResponse(res, item, "Order updated successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const assignTechnician = async (req, res) => {
  try {
    const { technicianId } = req.body;
    if (!technicianId || !mongoose.isValidObjectId(technicianId)) {
      return errorResponse(res, "Valid technician is required", 400);
    }

    await ensureDefaultOrderStatuses();
    const [order, technician] = await Promise.all([
      Order.findById(req.params.id),
      Technician.findById(technicianId).lean(),
    ]);

    if (!order) return errorResponse(res, "Order not found", 404);
    if (!technician || technician.isActive === false) {
      return errorResponse(res, "Technician was not found or is inactive", 400);
    }
    if (technician.isAvailable === false) {
      return errorResponse(res, `${technician.name} is currently unavailable and cannot be assigned`, 400);
    }

    const [currentStatus, assignedStatus] = await Promise.all([
      order.status
        ? OrderStatus.findOne({ code: order.status, isActive: { $ne: false } }).lean()
        : Promise.resolve(null),
      OrderStatus.findOne({ code: "ASSIGNED", isActive: { $ne: false } }).lean(),
    ]);
    const updateDoc = {
      $set: {
        technicianId: technician._id,
        updatedBy: req.user?.userId || null,
      },
    };

    const canTransitionToAssigned =
      assignedStatus &&
      order.status !== assignedStatus.code &&
      (!currentStatus || (currentStatus.allowedTransitions || []).includes(assignedStatus.code));
    if (canTransitionToAssigned) {
      updateDoc.$set.status = assignedStatus.code;
      updateDoc.$push = {
        statusHistory: {
          status: assignedStatus.code,
          changedAt: new Date(),
          changedBy: req.user?.userId || null,
          note: `Assigned to ${technician.name}`,
        },
      };
    }

    const updated = await Order.findByIdAndUpdate(req.params.id, updateDoc, { new: true });
    return successResponse(res, updated, "Technician assigned successfully");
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

module.exports = { createOrder, createOrderCheckout, getOrders, getOrderById, updateOrder, assignTechnician, deleteOrder };

