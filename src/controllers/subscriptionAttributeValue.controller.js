const SubscriptionAttributeValue = require("../models/SubscriptionAttributeValue.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const createSubscriptionAttributeValue = async (req, res) => {
  try {
    const item = await SubscriptionAttributeValue.create({
      ...req.body,
      createdBy: req.user?.userId || null,
    });
    return successResponse(res, item, "SubscriptionAttributeValue created successfully", 201);
  } catch (error) { return errorResponse(res, error.message); }
};

const getSubscriptionAttributeValues = async (req, res) => {
  try {
    const items = await SubscriptionAttributeValue.find().sort({ createdAt: -1 });
    return successResponse(res, items, "SubscriptionAttributeValues fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const getSubscriptionAttributeValueById = async (req, res) => {
  try {
    const item = await SubscriptionAttributeValue.findById(req.params.id);
    if (!item) return errorResponse(res, "SubscriptionAttributeValue not found", 404);
    return successResponse(res, item, "SubscriptionAttributeValue fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const updateSubscriptionAttributeValue = async (req, res) => {
  try {
    const item = await SubscriptionAttributeValue.findByIdAndUpdate(req.params.id, { ...req.body, updatedBy: req.user?.userId || null }, { new: true, runValidators: true });
    if (!item) return errorResponse(res, "SubscriptionAttributeValue not found", 404);
    return successResponse(res, item, "SubscriptionAttributeValue updated successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const deleteSubscriptionAttributeValue = async (req, res) => {
  try {
    const item = await SubscriptionAttributeValue.findByIdAndUpdate(req.params.id, { isActive: false, updatedBy: req.user?.userId || null }, { new: true });
    if (!item) return errorResponse(res, "SubscriptionAttributeValue not found", 404);
    return successResponse(res, item, "SubscriptionAttributeValue deleted successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

module.exports = { createSubscriptionAttributeValue, getSubscriptionAttributeValues, getSubscriptionAttributeValueById, updateSubscriptionAttributeValue, deleteSubscriptionAttributeValue };

