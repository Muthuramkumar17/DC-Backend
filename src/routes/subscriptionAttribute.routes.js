const express = require("express");
const auth = require("../middleware/auth");
const { createSubscriptionAttribute, getSubscriptionAttributes, getSubscriptionAttributeById, updateSubscriptionAttribute, deleteSubscriptionAttribute } = require("../controllers/subscriptionAttribute.controller");

const router = express.Router();
router.post("/", auth, createSubscriptionAttribute);
router.get("/", auth, getSubscriptionAttributes);
router.get("/:id", auth, getSubscriptionAttributeById);
router.put("/:id", auth, updateSubscriptionAttribute);
router.delete("/:id", auth, deleteSubscriptionAttribute);
module.exports = router;

