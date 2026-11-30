const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema(
  {
    entity: { type: String, required: true, trim: true },
    entityId: { type: mongoose.Schema.Types.ObjectId, required: true },
    action: { type: String, required: true, enum: ["CREATE", "UPDATE", "DELETE"] },
    before: { type: mongoose.Schema.Types.Mixed, default: null },
    after: { type: mongoose.Schema.Types.Mixed, default: null },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    ip: { type: String, trim: true, default: null },
    userAgent: { type: String, trim: true, default: null },
  },
  { timestamps: true, versionKey: false }
);

module.exports = mongoose.model("AuditLog", auditLogSchema);

