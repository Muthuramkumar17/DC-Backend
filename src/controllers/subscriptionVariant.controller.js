const SubscriptionVariant = require("../models/SubscriptionVariant.js");
const generateVariantKey = require("../utils/generateVariantKey.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const createSubscriptionVariant = async (req, res) => {
  try {
    const item = await SubscriptionVariant.create({
      ...req.body,
      variantKey: generateVariantKey(req.body.variantCombination),
      createdBy: req.user?.userId || null,
    });
    return successResponse(res, item, "SubscriptionVariant created successfully", 201);
  } catch (error) { return errorResponse(res, error.message); }
};

const getSubscriptionVariants = async (req, res) => {
  try {
    const items = await SubscriptionVariant.find().sort({ createdAt: -1 });
    return successResponse(res, items, "SubscriptionVariants fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const getSubscriptionVariantById = async (req, res) => {
  try {
    const item = await SubscriptionVariant.findById(req.params.id);
    if (!item) return errorResponse(res, "SubscriptionVariant not found", 404);
    return successResponse(res, item, "SubscriptionVariant fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const updateSubscriptionVariant = async (req, res) => {
  try {
    const item = await SubscriptionVariant.findByIdAndUpdate(req.params.id, { ...req.body, updatedBy: req.user?.userId || null }, { new: true, runValidators: true });
    if (!item) return errorResponse(res, "SubscriptionVariant not found", 404);
    return successResponse(res, item, "SubscriptionVariant updated successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const deleteSubscriptionVariant = async (req, res) => {
  try {
    const item = await SubscriptionVariant.findByIdAndUpdate(req.params.id, { isActive: false, updatedBy: req.user?.userId || null }, { new: true });
    if (!item) return errorResponse(res, "SubscriptionVariant not found", 404);
    return successResponse(res, item, "SubscriptionVariant deleted successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

module.exports = { createSubscriptionVariant, getSubscriptionVariants, getSubscriptionVariantById, updateSubscriptionVariant, deleteSubscriptionVariant };

