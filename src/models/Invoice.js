const mongoose = require("mongoose");

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, trim: true },
    invoiceType: { type: String, required: true, enum: ["ORDER", "SERVICE", "SUBSCRIPTION"] },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: "Order" },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: "Service" },
    subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: "Subscription" },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", required: true },
    billingAddressSnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
    invoiceItems: [{
      description: { type: String, required: true },
      variantDescription: { type: String, default: null },
      quantity: { type: Number, required: true },
      unitPrice: { type: Number, required: true },
      discount: { type: Number, default: 0 },
      taxableAmount: { type: Number, required: true },
      taxAmount: { type: Number, default: 0 },
      lineTotal: { type: Number, required: true },
    }],
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    taxableAmount: { type: Number, required: true },
    taxAmount: { type: Number, required: true },
    totalAmount: { type: Number, required: true },
    amountPaid: { type: Number, default: 0 },
    balanceDue: { type: Number, required: true },
    status: { type: String, default: "UNPAID" },
    issuedAt: { type: Date, default: null },
    dueDate: { type: Date, default: null },
    notes: { type: String, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("Invoice", invoiceSchema);
