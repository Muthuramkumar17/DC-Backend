const SubscriptionPricing = require("../models/SubscriptionPricing.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const createSubscriptionPricing = async (req, res) => {
  try {
    const item = await SubscriptionPricing.create({
      ...req.body,
      createdBy: req.user?.userId || null,
    });
    return successResponse(res, item, "SubscriptionPricing created successfully", 201);
  } catch (error) { return errorResponse(res, error.message); }
};

const getSubscriptionPricings = async (req, res) => {
  try {
    const items = await SubscriptionPricing.find().sort({ createdAt: -1 });
    return successResponse(res, items, "SubscriptionPricings fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const getSubscriptionPricingById = async (req, res) => {
  try {
    const item = await SubscriptionPricing.findById(req.params.id);
    if (!item) return errorResponse(res, "SubscriptionPricing not found", 404);
    return successResponse(res, item, "SubscriptionPricing fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const updateSubscriptionPricing = async (req, res) => {
  try {
    const item = await SubscriptionPricing.findByIdAndUpdate(req.params.id, { ...req.body, updatedBy: req.user?.userId || null }, { new: true, runValidators: true });
    if (!item) return errorResponse(res, "SubscriptionPricing not found", 404);
    return successResponse(res, item, "SubscriptionPricing updated successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const deleteSubscriptionPricing = async (req, res) => {
  try {
    const item = await SubscriptionPricing.findByIdAndUpdate(req.params.id, { isActive: false, updatedBy: req.user?.userId || null }, { new: true });
    if (!item) return errorResponse(res, "SubscriptionPricing not found", 404);
    return successResponse(res, item, "SubscriptionPricing deleted successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

module.exports = { createSubscriptionPricing, getSubscriptionPricings, getSubscriptionPricingById, updateSubscriptionPricing, deleteSubscriptionPricing };

