const express = require("express");
const auth = require("../middleware/auth.js");
const { createServiceVariant, getServiceVariants, getServiceVariantById, updateServiceVariant, deleteServiceVariant } = require("../controllers/serviceVariant.controller.js");

const router = express.Router();
router.post("/", auth, createServiceVariant);
router.get("/", auth, getServiceVariants);
router.get("/:id", auth, getServiceVariantById);
router.put("/:id", auth, updateServiceVariant);
router.delete("/:id", auth, deleteServiceVariant);
module.exports = router;

