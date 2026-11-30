const mongoose = require("mongoose");

const subscriptionVariantSchema = new mongoose.Schema(
  {
    subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: "Subscription", required: true },
    variantCombination: [{
    attributeId: { type: mongoose.Schema.Types.ObjectId, ref: "SubscriptionAttribute", required: true },
    valueId: { type: mongoose.Schema.Types.ObjectId, ref: "SubscriptionAttributeValue", required: true },
  }],
    variantKey: { type: String, required: true, unique: true, trim: true },
    skillIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Skill" }],
    durationMinutes: { type: Number, required: true, min: 0 },
    bufferMinutes: { type: Number, default: 0, min: 0 },
    totalServices: { type: Number, required: true, min: 1 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("SubscriptionVariant", subscriptionVariantSchema);

