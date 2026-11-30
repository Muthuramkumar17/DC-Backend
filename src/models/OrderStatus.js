const mongoose = require("mongoose");

const orderStatusSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    label: { type: String, required: true, trim: true },
    stageIndex: { type: Number, default: 0, min: 0, max: 3 },
    allowedTransitions: [{ type: String, uppercase: true, trim: true }],
    isInitial: { type: Boolean, default: false },
    isTerminal: { type: Boolean, default: false },
    displayOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("OrderStatus", orderStatusSchema);
