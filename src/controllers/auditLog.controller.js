const AuditLog = require("../models/AuditLog.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const createAuditLog = async (req, res) => {
  try {
    const item = await AuditLog.create({
      ...req.body,
      createdBy: req.user?.userId || null,
    });
    return successResponse(res, item, "AuditLog created successfully", 201);
  } catch (error) { return errorResponse(res, error.message); }
};

const getAuditLogs = async (req, res) => {
  try {
    const items = await AuditLog.find().sort({ createdAt: -1 });
    return successResponse(res, items, "AuditLogs fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const getAuditLogById = async (req, res) => {
  try {
    const item = await AuditLog.findById(req.params.id);
    if (!item) return errorResponse(res, "AuditLog not found", 404);
    return successResponse(res, item, "AuditLog fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const updateAuditLog = async (req, res) => {
  try {
    const item = await AuditLog.findByIdAndUpdate(req.params.id, { ...req.body, updatedBy: req.user?.userId || null }, { new: true, runValidators: true });
    if (!item) return errorResponse(res, "AuditLog not found", 404);
    return successResponse(res, item, "AuditLog updated successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const deleteAuditLog = async (req, res) => {
  try {
    const item = await AuditLog.findByIdAndUpdate(req.params.id, { isActive: false, updatedBy: req.user?.userId || null }, { new: true });
    if (!item) return errorResponse(res, "AuditLog not found", 404);
    return successResponse(res, item, "AuditLog deleted successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

module.exports = { createAuditLog, getAuditLogs, getAuditLogById, updateAuditLog, deleteAuditLog };

