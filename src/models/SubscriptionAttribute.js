const mongoose = require("mongoose");

const subscriptionAttributeSchema = new mongoose.Schema(
  {
    subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: "Subscription", required: true },
    attributeName: { type: String, required: true, trim: true },
    displayOrder: { type: Number, default: 0 },
    isRequired: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("SubscriptionAttribute", subscriptionAttributeSchema);

