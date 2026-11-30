const express = require("express");
const auth = require("../middleware/auth");
const { createServicePricing, getServicePricings, getServicePricingById, updateServicePricing, deleteServicePricing } = require("../controllers/servicePricing.controller");

const router = express.Router();
router.post("/", auth, createServicePricing);
router.get("/", auth, getServicePricings);
router.get("/:id", auth, getServicePricingById);
router.put("/:id", auth, updateServicePricing);
router.delete("/:id", auth, deleteServicePricing);
module.exports = router;

