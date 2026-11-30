const express = require("express");
const auth = require("../middleware/auth.js");
const { createServiceAttributeValue, getServiceAttributeValues, getServiceAttributeValueById, updateServiceAttributeValue, deleteServiceAttributeValue } = require("../controllers/serviceAttributeValue.controller.js");

const router = express.Router();
router.post("/", auth, createServiceAttributeValue);
router.get("/", auth, getServiceAttributeValues);
router.get("/:id", auth, getServiceAttributeValueById);
router.put("/:id", auth, updateServiceAttributeValue);
router.delete("/:id", auth, deleteServiceAttributeValue);
module.exports = router;

