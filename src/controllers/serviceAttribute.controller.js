const ServiceAttribute = require("../models/ServiceAttribute.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const createServiceAttribute = async (req, res) => {
  try {
    const item = await ServiceAttribute.create({
      ...req.body,
      createdBy: req.user?.userId || null,
    });
    return successResponse(res, item, "ServiceAttribute created successfully", 201);
  } catch (error) { return errorResponse(res, error.message); }
};

const getServiceAttributes = async (req, res) => {
  try {
    const items = await ServiceAttribute.find().sort({ createdAt: -1 });
    return successResponse(res, items, "ServiceAttributes fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const getServiceAttributeById = async (req, res) => {
  try {
    const item = await ServiceAttribute.findById(req.params.id);
    if (!item) return errorResponse(res, "ServiceAttribute not found", 404);
    return successResponse(res, item, "ServiceAttribute fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const updateServiceAttribute = async (req, res) => {
  try {
    const item = await ServiceAttribute.findByIdAndUpdate(req.params.id, { ...req.body, updatedBy: req.user?.userId || null }, { new: true, runValidators: true });
    if (!item) return errorResponse(res, "ServiceAttribute not found", 404);
    return successResponse(res, item, "ServiceAttribute updated successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const deleteServiceAttribute = async (req, res) => {
  try {
    const item = await ServiceAttribute.findByIdAndUpdate(req.params.id, { isActive: false, updatedBy: req.user?.userId || null }, { new: true });
    if (!item) return errorResponse(res, "ServiceAttribute not found", 404);
    return successResponse(res, item, "ServiceAttribute deleted successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

module.exports = { createServiceAttribute, getServiceAttributes, getServiceAttributeById, updateServiceAttribute, deleteServiceAttribute };

