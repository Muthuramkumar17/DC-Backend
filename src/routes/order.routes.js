const express = require("express");
const auth = require("../middleware/auth.js");
const { createOrder, createOrderCheckout, getOrders, getOrderById, updateOrder, assignTechnician, deleteOrder } = require("../controllers/order.controller.js");

const router = express.Router();
router.post("/checkout", auth, createOrderCheckout);
router.post("/", auth, createOrder);
router.get("/", auth, getOrders);
router.get("/:id", auth, getOrderById);
router.put("/:id/assign-technician", auth, assignTechnician);
router.put("/:id", auth, updateOrder);
router.delete("/:id", auth, deleteOrder);
module.exports = router;

