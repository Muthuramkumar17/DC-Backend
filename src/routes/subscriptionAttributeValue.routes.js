const express = require("express");
const auth = require("../middleware/auth");
const { createSubscriptionAttributeValue, getSubscriptionAttributeValues, getSubscriptionAttributeValueById, updateSubscriptionAttributeValue, deleteSubscriptionAttributeValue } = require("../controllers/subscriptionAttributeValue.controller");

const router = express.Router();
router.post("/", auth, createSubscriptionAttributeValue);
router.get("/", auth, getSubscriptionAttributeValues);
router.get("/:id", auth, getSubscriptionAttributeValueById);
router.put("/:id", auth, updateSubscriptionAttributeValue);
router.delete("/:id", auth, deleteSubscriptionAttributeValue);
module.exports = router;

