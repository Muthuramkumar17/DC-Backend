const mongoose = require("mongoose");

const addressSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },

    label: {
      type: String,
      enum: [
        "HOME",
        "OFFICE",
        "BILLING",
        "SERVICE",
      ],
      default: "HOME",
    },

    apartmentName: {
      type: String,
      trim: true,
      default: null,
    },

    landmark: {
      type: String,
      trim: true,
      default: null,
    },

    doorNo: {
      type: String,
      trim: true,
      default: null,
    },

    street: {
      type: String,
      trim: true,
      default: null,
    },

    area: {
      type: String,
      trim: true,
      default: null,
    },

    city: {
      type: String,
      required: true,
      trim: true,
    },

    state: {
      type: String,
      required: true,
      trim: true,
    },

    pincode: {
      type: String,
      trim: true,
      default: null,
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

addressSchema.index({
  customer: 1,
});

module.exports = mongoose.model(
  "Address",
  addressSchema
);