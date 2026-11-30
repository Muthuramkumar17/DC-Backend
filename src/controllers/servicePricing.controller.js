const ServicePricing = require("../models/ServicePricing.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const createServicePricing = async (req, res) => {
  try {
    const item = await ServicePricing.create({
      ...req.body,
      createdBy: req.user?.userId || null,
    });
    return successResponse(res, item, "ServicePricing created successfully", 201);
  } catch (error) { return errorResponse(res, error.message); }
};

const getServicePricings = async (req, res) => {
  try {
    const items = await ServicePricing.find().sort({ createdAt: -1 });
    return successResponse(res, items, "ServicePricings fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const getServicePricingById = async (req, res) => {
  try {
    const item = await ServicePricing.findById(req.params.id);
    if (!item) return errorResponse(res, "ServicePricing not found", 404);
    return successResponse(res, item, "ServicePricing fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const updateServicePricing = async (req, res) => {
  try {
    const item = await ServicePricing.findByIdAndUpdate(req.params.id, { ...req.body, updatedBy: req.user?.userId || null }, { new: true, runValidators: true });
    if (!item) return errorResponse(res, "ServicePricing not found", 404);
    return successResponse(res, item, "ServicePricing updated successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const deleteServicePricing = async (req, res) => {
  try {
    const item = await ServicePricing.findByIdAndUpdate(req.params.id, { isActive: false, updatedBy: req.user?.userId || null }, { new: true });
    if (!item) return errorResponse(res, "ServicePricing not found", 404);
    return successResponse(res, item, "ServicePricing deleted successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

module.exports = { createServicePricing, getServicePricings, getServicePricingById, updateServicePricing, deleteServicePricing };

