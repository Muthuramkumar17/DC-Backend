const express = require("express");
const auth = require("../middleware/auth");
const { createServiceAttribute, getServiceAttributes, getServiceAttributeById, updateServiceAttribute, deleteServiceAttribute } = require("../controllers/serviceAttribute.controller");

const router = express.Router();
router.post("/", auth, createServiceAttribute);
router.get("/", auth, getServiceAttributes);
router.get("/:id", auth, getServiceAttributeById);
router.put("/:id", auth, updateServiceAttribute);
router.delete("/:id", auth, deleteServiceAttribute);
module.exports = router;

