const mongoose = require("mongoose");

const subscriptionAttributeValueSchema = new mongoose.Schema(
  {
    attributeId: { type: mongoose.Schema.Types.ObjectId, ref: "SubscriptionAttribute", required: true },
    value: { type: String, required: true, trim: true },
    displayOrder: { type: Number, default: 0 },
    isRequired: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("SubscriptionAttributeValue", subscriptionAttributeValueSchema);

