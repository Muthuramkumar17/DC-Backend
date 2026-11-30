const mongoose = require("mongoose");

const subscriptionPricingSchema = new mongoose.Schema(
  {
    subscriptionVariantId: { type: mongoose.Schema.Types.ObjectId, ref: "SubscriptionVariant", required: true },
    taxId: { type: mongoose.Schema.Types.ObjectId, ref: "Tax" },
    price: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("SubscriptionPricing", subscriptionPricingSchema);

