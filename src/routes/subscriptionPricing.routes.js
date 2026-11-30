const express = require("express");
const auth = require("../middleware/auth");
const { createSubscriptionPricing, getSubscriptionPricings, getSubscriptionPricingById, updateSubscriptionPricing, deleteSubscriptionPricing } = require("../controllers/subscriptionPricing.controller");

const router = express.Router();
router.post("/", auth, createSubscriptionPricing);
router.get("/", auth, getSubscriptionPricings);
router.get("/:id", auth, getSubscriptionPricingById);
router.put("/:id", auth, updateSubscriptionPricing);
router.delete("/:id", auth, deleteSubscriptionPricing);
module.exports = router;

