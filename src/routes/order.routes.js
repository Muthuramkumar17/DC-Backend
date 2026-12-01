const express = require("express");
const auth = require("../middleware/auth.js");
const {
  createOrder,
  createOrderCheckout,
  getOrders,
  getOrderById,
  updateOrder,
  updateSiteVisitQuote,
  assignTechnician,
  updateFulfillmentGroup,
  deleteOrder,
} = require("../controllers/order.controller.js");

const router = express.Router();
router.post("/checkout", auth, createOrderCheckout);
router.post("/", auth, createOrder);
router.get("/", auth, getOrders);
router.get("/:id", auth, getOrderById);
// Temporary: allow fulfillment status and technician updates without authentication.
router.put("/:id/fulfillment-groups/:groupKey", updateFulfillmentGroup);
router.put("/:id/site-visit-quote", auth, updateSiteVisitQuote);
router.put("/:id/assign-technician", auth, assignTechnician);
router.put("/:id", auth, updateOrder);
router.delete("/:id", auth, deleteOrder);
module.exports = router;

