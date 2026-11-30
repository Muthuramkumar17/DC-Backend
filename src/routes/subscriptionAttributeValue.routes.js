const express = require("express");
const auth = require("../middleware/auth.js");
const { createSubscriptionAttributeValue, getSubscriptionAttributeValues, getSubscriptionAttributeValueById, updateSubscriptionAttributeValue, deleteSubscriptionAttributeValue } = require("../controllers/subscriptionAttributeValue.controller.js");

const router = express.Router();
router.post("/", auth, createSubscriptionAttributeValue);
router.get("/", auth, getSubscriptionAttributeValues);
router.get("/:id", auth, getSubscriptionAttributeValueById);
router.put("/:id", auth, updateSubscriptionAttributeValue);
router.delete("/:id", auth, deleteSubscriptionAttributeValue);
module.exports = router;

