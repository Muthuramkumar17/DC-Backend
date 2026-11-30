const express = require("express");
const auth = require("../middleware/auth.js");
const { createSubscription, getSubscriptions, getSubscriptionById, updateSubscription, deleteSubscription } = require("../controllers/subscription.controller.js");

const router = express.Router();
router.post("/", auth, createSubscription);
router.get("/", auth, getSubscriptions);
router.get("/:id", auth, getSubscriptionById);
router.put("/:id", auth, updateSubscription);
router.delete("/:id", auth, deleteSubscription);
module.exports = router;

