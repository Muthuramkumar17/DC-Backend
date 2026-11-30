const mongoose = require("mongoose");

const customerSchema = new mongoose.Schema(
  {
    customerCode: { type: String, unique: true, trim: true },
    fullName: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    alternateMobile: { type: String, trim: true, default: null },
    email: { type: String, lowercase: true, trim: true, default: null },
    notes: { type: String, trim: true, default: null },
    isActive: { type: Boolean, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("Customer", customerSchema);
