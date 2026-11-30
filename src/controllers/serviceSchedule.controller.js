const ServiceSchedule = require("../models/ServiceSchedule.js");
const generateCounter = require("../utils/generateCounter.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const createServiceSchedule = async (req, res) => {
  try {
    const item = await ServiceSchedule.create({
      ...req.body,
      serviceNumber: await generateCounter("service", "SER"),
      createdBy: req.user?.userId || null,
    });
    return successResponse(res, item, "Service schedule created successfully", 201);
  } catch (error) { return errorResponse(res, error.message); }
};
const getServiceSchedules = async (req, res) => {
  try { return successResponse(res, await ServiceSchedule.find().sort({ createdAt: -1 }), "Service schedules fetched successfully"); }
  catch (error) { return errorResponse(res, error.message); }
};
const getServiceScheduleById = async (req, res) => {
  try { const item = await ServiceSchedule.findById(req.params.id); if (!item) return errorResponse(res, "ServiceSchedule not found", 404); return successResponse(res, item, "Service schedule fetched successfully"); }
  catch (error) { return errorResponse(res, error.message); }
};
const updateServiceSchedule = async (req, res) => {
  try { const item = await ServiceSchedule.findByIdAndUpdate(req.params.id, { ...req.body, updatedBy: req.user?.userId || null }, { new: true, runValidators: true }); if (!item) return errorResponse(res, "ServiceSchedule not found", 404); return successResponse(res, item, "Service schedule updated successfully"); }
  catch (error) { return errorResponse(res, error.message); }
};
const deleteServiceSchedule = async (req, res) => {
  try { const item = await ServiceSchedule.findByIdAndUpdate(req.params.id, { updatedBy: req.user?.userId || null }, { new: true }); if (!item) return errorResponse(res, "ServiceSchedule not found", 404); return successResponse(res, item, "Service schedule deleted successfully"); }
  catch (error) { return errorResponse(res, error.message); }
};
module.exports = { createServiceSchedule, getServiceSchedules, getServiceScheduleById, updateServiceSchedule, deleteServiceSchedule };
