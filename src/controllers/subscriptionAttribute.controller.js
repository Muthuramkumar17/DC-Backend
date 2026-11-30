const SubscriptionAttribute = require("../models/SubscriptionAttribute.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const createSubscriptionAttribute = async (req, res) => {
  try {
    const item = await SubscriptionAttribute.create({
      ...req.body,
      createdBy: req.user?.userId || null,
    });
    return successResponse(res, item, "SubscriptionAttribute created successfully", 201);
  } catch (error) { return errorResponse(res, error.message); }
};

const getSubscriptionAttributes = async (req, res) => {
  try {
    const items = await SubscriptionAttribute.find().sort({ createdAt: -1 });
    return successResponse(res, items, "SubscriptionAttributes fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const getSubscriptionAttributeById = async (req, res) => {
  try {
    const item = await SubscriptionAttribute.findById(req.params.id);
    if (!item) return errorResponse(res, "SubscriptionAttribute not found", 404);
    return successResponse(res, item, "SubscriptionAttribute fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const updateSubscriptionAttribute = async (req, res) => {
  try {
    const item = await SubscriptionAttribute.findByIdAndUpdate(req.params.id, { ...req.body, updatedBy: req.user?.userId || null }, { new: true, runValidators: true });
    if (!item) return errorResponse(res, "SubscriptionAttribute not found", 404);
    return successResponse(res, item, "SubscriptionAttribute updated successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const deleteSubscriptionAttribute = async (req, res) => {
  try {
    const item = await SubscriptionAttribute.findByIdAndUpdate(req.params.id, { isActive: false, updatedBy: req.user?.userId || null }, { new: true });
    if (!item) return errorResponse(res, "SubscriptionAttribute not found", 404);
    return successResponse(res, item, "SubscriptionAttribute deleted successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

module.exports = { createSubscriptionAttribute, getSubscriptionAttributes, getSubscriptionAttributeById, updateSubscriptionAttribute, deleteSubscriptionAttribute };

