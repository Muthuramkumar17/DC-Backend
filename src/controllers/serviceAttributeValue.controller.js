const ServiceAttributeValue = require("../models/ServiceAttributeValue.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const createServiceAttributeValue = async (req, res) => {
  try {
    const item = await ServiceAttributeValue.create({
      ...req.body,
      createdBy: req.user?.userId || null,
    });
    return successResponse(res, item, "ServiceAttributeValue created successfully", 201);
  } catch (error) { return errorResponse(res, error.message); }
};

const getServiceAttributeValues = async (req, res) => {
  try {
    const items = await ServiceAttributeValue.find().sort({ createdAt: -1 });
    return successResponse(res, items, "ServiceAttributeValues fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const getServiceAttributeValueById = async (req, res) => {
  try {
    const item = await ServiceAttributeValue.findById(req.params.id);
    if (!item) return errorResponse(res, "ServiceAttributeValue not found", 404);
    return successResponse(res, item, "ServiceAttributeValue fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const updateServiceAttributeValue = async (req, res) => {
  try {
    const item = await ServiceAttributeValue.findByIdAndUpdate(req.params.id, { ...req.body, updatedBy: req.user?.userId || null }, { new: true, runValidators: true });
    if (!item) return errorResponse(res, "ServiceAttributeValue not found", 404);
    return successResponse(res, item, "ServiceAttributeValue updated successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const deleteServiceAttributeValue = async (req, res) => {
  try {
    const item = await ServiceAttributeValue.findByIdAndUpdate(req.params.id, { isActive: false, updatedBy: req.user?.userId || null }, { new: true });
    if (!item) return errorResponse(res, "ServiceAttributeValue not found", 404);
    return successResponse(res, item, "ServiceAttributeValue deleted successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

module.exports = { createServiceAttributeValue, getServiceAttributeValues, getServiceAttributeValueById, updateServiceAttributeValue, deleteServiceAttributeValue };

