const ServiceVariant = require("../models/ServiceVariant.js");
const generateVariantKey = require("../utils/generateVariantKey.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const createServiceVariant = async (req, res) => {
  try {
    const item = await ServiceVariant.create({
      ...req.body,
      variantKey: generateVariantKey(req.body.variantCombination),
      createdBy: req.user?.userId || null,
    });
    return successResponse(res, item, "ServiceVariant created successfully", 201);
  } catch (error) { return errorResponse(res, error.message); }
};

const getServiceVariants = async (req, res) => {
  try {
    const items = await ServiceVariant.find().sort({ createdAt: -1 });
    return successResponse(res, items, "ServiceVariants fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const getServiceVariantById = async (req, res) => {
  try {
    const item = await ServiceVariant.findById(req.params.id);
    if (!item) return errorResponse(res, "ServiceVariant not found", 404);
    return successResponse(res, item, "ServiceVariant fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const updateServiceVariant = async (req, res) => {
  try {
    const item = await ServiceVariant.findByIdAndUpdate(req.params.id, { ...req.body, updatedBy: req.user?.userId || null }, { new: true, runValidators: true });
    if (!item) return errorResponse(res, "ServiceVariant not found", 404);
    return successResponse(res, item, "ServiceVariant updated successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const deleteServiceVariant = async (req, res) => {
  try {
    const item = await ServiceVariant.findByIdAndUpdate(req.params.id, { isActive: false, updatedBy: req.user?.userId || null }, { new: true });
    if (!item) return errorResponse(res, "ServiceVariant not found", 404);
    return successResponse(res, item, "ServiceVariant deleted successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

module.exports = { createServiceVariant, getServiceVariants, getServiceVariantById, updateServiceVariant, deleteServiceVariant };

