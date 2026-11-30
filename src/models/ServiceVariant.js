const mongoose = require("mongoose");

const serviceVariantSchema = new mongoose.Schema(
  {
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: "Service", required: true },
    variantCombination: [{
    attributeId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceAttribute", required: true },
    valueId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceAttributeValue", required: true },
  }],
    variantKey: { type: String, required: true, unique: true, trim: true },
    skillIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Skill" }],
    durationMinutes: { type: Number, required: true, min: 0 },
    bufferMinutes: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("ServiceVariant", serviceVariantSchema);

