const ProductPricing = require("../models/ProductPricing.js");
const Tax = require("../models/Tax.js");
const { successResponse, errorResponse } = require("../utils/response.js");

const getDefaultTaxId = async () => {
  const tax = await Tax.findOne({
    cgstRate: 9,
    sgstRate: 9,
    isActive: { $ne: false },
  }).sort({ createdAt: 1 });
  return tax?._id || null;
};

const createProductPricing = async (req, res) => {
  try {
    const taxId = req.body.taxId || await getDefaultTaxId();
    const item = await ProductPricing.create({
      ...req.body,
      taxId,
      createdBy: req.user?.userId || null,
    });
    return successResponse(res, item, "ProductPricing created successfully", 201);
  } catch (error) { return errorResponse(res, error.message); }
};

const getProductPricings = async (req, res) => {
  try {
    const showInactive = String(req.query.includeInactive).toLowerCase() === "true";
    const filter = { isActive: showInactive ? false : true };
    const items = await ProductPricing.find(filter)
      .sort({ createdAt: -1 })
      .populate({
        path: "productVariantId",
        populate: [
          { path: "productId", select: "productName" },
          { path: "variantCombination.attributeId", select: "attributeName" },
          { path: "variantCombination.valueId", select: "value" },
        ],
      });

    const rows = items.map((item) => {
      const row = item.toObject();
      const variant = row.productVariantId;
      const attributes = (variant?.variantCombination || [])
        .map(({ attributeId, valueId }) => {
          const attribute = attributeId?.attributeName;
          const value = valueId?.value;
          if (attribute && value) return `${attribute}: ${value}`;
          return attribute || value;
        })
        .filter(Boolean);

      row.productVariantDisplay = [
        variant?.productId?.productName,
        ...attributes,
      ].filter(Boolean).join(" · ") || "Product variant unavailable";

      return row;
    });

    if (process.env.NODE_ENV !== "production") {
      console.debug("[pricing] query", { includeInactive: req.query.includeInactive, filter, count: rows.length, active: rows.filter((row) => row.isActive === true).length, inactive: rows.filter((row) => row.isActive === false).length });
    }

    return successResponse(res, rows, "ProductPricings fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const getProductPricingById = async (req, res) => {
  try {
    const item = await ProductPricing.findById(req.params.id);
    if (!item) return errorResponse(res, "ProductPricing not found", 404);
    return successResponse(res, item, "ProductPricing fetched successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const updateProductPricing = async (req, res) => {
  try {
    const updates = { ...req.body, updatedBy: req.user?.userId || null };
    if (!Object.prototype.hasOwnProperty.call(req.body, "taxId") || !req.body.taxId) {
      updates.taxId = await getDefaultTaxId();
    }
    const item = await ProductPricing.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
    if (!item) return errorResponse(res, "ProductPricing not found", 404);
    return successResponse(res, item, "ProductPricing updated successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

const deleteProductPricing = async (req, res) => {
  try {
    const item = await ProductPricing.findByIdAndUpdate(req.params.id, { isActive: false, updatedBy: req.user?.userId || null }, { new: true });
    if (!item) return errorResponse(res, "ProductPricing not found", 404);
    return successResponse(res, item, "ProductPricing deleted successfully");
  } catch (error) { return errorResponse(res, error.message); }
};

module.exports = { createProductPricing, getProductPricings, getProductPricingById, updateProductPricing, deleteProductPricing };

