const express = require("express");
const cors = require("cors");

const roleRoutes = require("./routes/role.routes");
const authRoutes = require("./routes/auth.routes");
const userRoutes = require("./routes/user.routes");
const customerRoutes = require("./routes/customer.routes");
const addressRoutes = require("./routes/address.routes");
const productRoutes = require("./routes/product.routes");
const productAttributeRoutes = require("./routes/productAttribute.routes");
const productAttributeValueRoutes = require("./routes/productAttributeValue.routes");
const productVariantRoutes = require("./routes/productVariant.routes");
const productPricingRoutes = require("./routes/productPricing.routes");
const orderRoutes = require("./routes/order.routes");
const orderStatusRoutes = require("./routes/orderStatus.routes");
const paymentMethodRoutes = require("./routes/paymentMethod.routes");
const taxRoutes = require("./routes/tax.routes");
const invoiceRoutes = require("./routes/invoice.routes");
const paymentRoutes = require("./routes/payment.routes");
const skillRoutes = require("./routes/skill.routes");
const timeSlotRoutes = require("./routes/timeSlot.routes");
const technicianRoutes = require("./routes/technician.routes");
const technicianAllocationRoutes = require("./routes/technicianAllocation.routes");
const auditLogRoutes = require("./routes/auditLog.routes");

const app = express();
app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.status(200).json({ success: true, message: "MKPL Backend Running" });
});

app.use("/api/roles", roleRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/customers", customerRoutes);
app.use("/api/addresses", addressRoutes);
app.use("/api/products", productRoutes);
app.use("/api/product-attributes", productAttributeRoutes);
app.use("/api/product-attribute-values", productAttributeValueRoutes);
app.use("/api/product-variants", productVariantRoutes);
app.use("/api/product-pricings", productPricingRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/order-statuses", orderStatusRoutes);
app.use("/api/payment-methods", paymentMethodRoutes);
app.use("/api/taxes", taxRoutes);
app.use("/api/invoices", invoiceRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/skills", skillRoutes);
app.use("/api/time-slots", timeSlotRoutes);
app.use("/api/technicians", technicianRoutes);
app.use("/api/technician-allocations", technicianAllocationRoutes);
app.use("/api/audit-logs", auditLogRoutes);

module.exports = app;

