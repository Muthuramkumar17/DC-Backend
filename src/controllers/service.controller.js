const Service = require("../models/Service.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const createService = async (req, res) => {
  try {
    const item = await Service.create({
      ...req.body,
      createdBy: req.user?.userId || null,
    });
    return successResponse(res, item, "Service created successfully", 201);
  } catch (error) { return errorResponse(res, error.message); }
};

const getServices = async (req, res) => {
  try {
    const items = await Service.find().sort({ createdAt: -1 });
    return successResponse(res, items, "Services fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const getServiceById = async (req, res) => {
  try {
    const item = await Service.findById(req.params.id);
    if (!item) return errorResponse(res, "Service not found", 404);
    return successResponse(res, item, "Service fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const updateService = async (req, res) => {
  try {
    const item = await Service.findByIdAndUpdate(req.params.id, { ...req.body, updatedBy: req.user?.userId || null }, { new: true, runValidators: true });
    if (!item) return errorResponse(res, "Service not found", 404);
    return successResponse(res, item, "Service updated successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const deleteService = async (req, res) => {
  try {
    const item = await Service.findByIdAndUpdate(req.params.id, { isActive: false, updatedBy: req.user?.userId || null }, { new: true });
    if (!item) return errorResponse(res, "Service not found", 404);
    return successResponse(res, item, "Service deleted successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

module.exports = { createService, getServices, getServiceById, updateService, deleteService };

