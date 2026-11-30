const Subscription = require("../models/subscription.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const createSubscription = async (req, res) => {
  try {
    const item = await Subscription.create({
      ...req.body,
      createdBy: req.user?.userId || null,
    });
    return successResponse(res, item, "Subscription created successfully", 201);
  } catch (error) { return errorResponse(res, error.message); }
};

const getSubscriptions = async (req, res) => {
  try {
    const items = await Subscription.find().sort({ createdAt: -1 });
    return successResponse(res, items, "Subscriptions fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const getSubscriptionById = async (req, res) => {
  try {
    const item = await Subscription.findById(req.params.id);
    if (!item) return errorResponse(res, "Subscription not found", 404);
    return successResponse(res, item, "Subscription fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const updateSubscription = async (req, res) => {
  try {
    const item = await Subscription.findByIdAndUpdate(req.params.id, { ...req.body, updatedBy: req.user?.userId || null }, { new: true, runValidators: true });
    if (!item) return errorResponse(res, "Subscription not found", 404);
    return successResponse(res, item, "Subscription updated successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const deleteSubscription = async (req, res) => {
  try {
    const item = await Subscription.findByIdAndUpdate(req.params.id, { isActive: false, updatedBy: req.user?.userId || null }, { new: true });
    if (!item) return errorResponse(res, "Subscription not found", 404);
    return successResponse(res, item, "Subscription deleted successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

module.exports = { createSubscription, getSubscriptions, getSubscriptionById, updateSubscription, deleteSubscription };

