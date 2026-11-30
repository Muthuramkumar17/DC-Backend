const express = require("express");
const auth = require("../middleware/auth");
const { createServiceAttributeValue, getServiceAttributeValues, getServiceAttributeValueById, updateServiceAttributeValue, deleteServiceAttributeValue } = require("../controllers/serviceAttributeValue.controller");

const router = express.Router();
router.post("/", auth, createServiceAttributeValue);
router.get("/", auth, getServiceAttributeValues);
router.get("/:id", auth, getServiceAttributeValueById);
router.put("/:id", auth, updateServiceAttributeValue);
router.delete("/:id", auth, deleteServiceAttributeValue);
module.exports = router;

