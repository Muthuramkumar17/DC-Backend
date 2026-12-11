const Technician = require("../models/Technician.js");
const generateCounter = require("../utils/generateCounter.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const createTechnician = async (req, res) => {
  try {
    const generatedCode = await generateCounter("technician", "TECH");
    const item = await Technician.create({
      ...req.body,
      technicianCode: generatedCode,
      createdBy: req.user?.userId || null,
    });
    return successResponse(res, item, "Technician created successfully", 201);
  } catch (error) { return errorResponse(res, error.message); }
};

const getTechnicians = async (req, res) => {
  try {
    const filter = req.isTechnician
      ? { userId: req.user?.userId, isActive: { $ne: false } }
      : {};
    const items = await Technician.find(filter).sort({ createdAt: -1 });
    return successResponse(res, items, "Technicians fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const getTechnicianById = async (req, res) => {
  try {
    const item = await Technician.findById(req.params.id);
    if (!item) return errorResponse(res, "Technician not found", 404);
    if (
      req.isTechnician &&
      String(item.userId || "") !== String(req.user?.userId || "")
    ) {
      return errorResponse(res, "Technician not found", 404);
    }
    return successResponse(res, item, "Technician fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const updateTechnician = async (req, res) => {
  try {
    const item = await Technician.findByIdAndUpdate(req.params.id, { ...req.body, updatedBy: req.user?.userId || null }, { new: true, runValidators: true });
    if (!item) return errorResponse(res, "Technician not found", 404);
    return successResponse(res, item, "Technician updated successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const deleteTechnician = async (req, res) => {
  try {
    const item = await Technician.findByIdAndUpdate(req.params.id, { isActive: false, updatedBy: req.user?.userId || null }, { new: true });
    if (!item) return errorResponse(res, "Technician not found", 404);
    return successResponse(res, item, "Technician deleted successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

module.exports = { createTechnician, getTechnicians, getTechnicianById, updateTechnician, deleteTechnician };

