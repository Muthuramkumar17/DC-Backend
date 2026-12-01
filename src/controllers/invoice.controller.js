const Invoice = require("../models/Invoice.js");
const generateCounter = require("../utils/generateCounter.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const createInvoice = async (req, res) => {
  try {
    const generatedCode = await generateCounter("invoice", "INV");
    const item = await Invoice.create({
      ...req.body,
      invoiceNumber: generatedCode,
      createdBy: req.user?.userId || null,
    });
    return successResponse(res, item, "Invoice created successfully", 201);
  } catch (error) { return errorResponse(res, error.message); }
};

const getInvoices = async (req, res) => {
  try {
    const filter = req.query.orderId ? { orderId: req.query.orderId } : {};
    const items = await Invoice.find(filter).sort({ createdAt: -1 });
    return successResponse(res, items, "Invoices fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const getInvoiceById = async (req, res) => {
  try {
    const item = await Invoice.findById(req.params.id);
    if (!item) return errorResponse(res, "Invoice not found", 404);
    return successResponse(res, item, "Invoice fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const updateInvoice = async (req, res) => {
  try {
    const item = await Invoice.findByIdAndUpdate(req.params.id, { ...req.body, updatedBy: req.user?.userId || null }, { new: true, runValidators: true });
    if (!item) return errorResponse(res, "Invoice not found", 404);
    return successResponse(res, item, "Invoice updated successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const deleteInvoice = async (req, res) => {
  try {
    const item = await Invoice.findByIdAndUpdate(req.params.id, { isActive: false, updatedBy: req.user?.userId || null }, { new: true });
    if (!item) return errorResponse(res, "Invoice not found", 404);
    return successResponse(res, item, "Invoice deleted successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

module.exports = { createInvoice, getInvoices, getInvoiceById, updateInvoice, deleteInvoice };

