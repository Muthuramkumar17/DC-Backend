const express = require("express");
const auth = require("../middleware/auth");
const { createSubscriptionVariant, getSubscriptionVariants, getSubscriptionVariantById, updateSubscriptionVariant, deleteSubscriptionVariant } = require("../controllers/subscriptionVariant.controller");

const router = express.Router();
router.post("/", auth, createSubscriptionVariant);
router.get("/", auth, getSubscriptionVariants);
router.get("/:id", auth, getSubscriptionVariantById);
router.put("/:id", auth, updateSubscriptionVariant);
router.delete("/:id", auth, deleteSubscriptionVariant);
module.exports = router;

