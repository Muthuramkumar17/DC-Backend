const mongoose = require("mongoose");

const serviceScheduleSchema = new mongoose.Schema(
  {
    serviceNumber: { type: String, required: true, unique: true, trim: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", required: true },
    addressId: { type: mongoose.Schema.Types.ObjectId, ref: "Address", required: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: "Service", required: true },
    serviceVariantId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceVariant" },
    preferredServiceDate: { type: Date, default: null },
    preferredTimeSlotId: { type: mongoose.Schema.Types.ObjectId, ref: "TimeSlot" },
    requiresSiteVisit: { type: Boolean, default: false },
    siteVisitDate: { type: Date, default: null },
    siteVisitTimeSlotId: { type: mongoose.Schema.Types.ObjectId, ref: "TimeSlot" },
    siteVisitStatus: { type: String, default: null },
    siteVisitReport: {
      notes: { type: String, default: null },
      measurements: { type: mongoose.Schema.Types.Mixed, default: null },
      quotedAmount: { type: Number, default: null },
    },
    serviceDate: { type: Date, default: null },
    status: { type: String, default: null },
    notes: { type: String, default: null },
    statusHistory: [{
      status: { type: String },
      changedAt: { type: Date, default: Date.now },
      changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      note: { type: String, default: null },
    }],
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    cancelReason: { type: String, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("ServiceSchedule", serviceScheduleSchema);
