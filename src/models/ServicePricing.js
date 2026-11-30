const mongoose = require("mongoose");

const servicePricingSchema = new mongoose.Schema(
  {
    serviceVariantId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceVariant" },
    taxId: { type: mongoose.Schema.Types.ObjectId, ref: "Tax" },
    price: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("ServicePricing", servicePricingSchema);

