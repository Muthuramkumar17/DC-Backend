const mongoose = require("mongoose");

const serviceAttributeSchema = new mongoose.Schema(
  {
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: "Service", required: true },
    attributeName: { type: String, required: true, trim: true },
    displayOrder: { type: Number, default: 0 },
    isRequired: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("ServiceAttribute", serviceAttributeSchema);

