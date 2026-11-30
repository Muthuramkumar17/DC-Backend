const express = require("express");
const auth = require("../middleware/auth");
const { createTechnician, getTechnicians, getTechnicianById, updateTechnician, deleteTechnician } = require("../controllers/technician.controller");

const router = express.Router();
router.post("/", auth, createTechnician);
router.get("/", auth, getTechnicians);
router.get("/:id", auth, getTechnicianById);
router.put("/:id", auth, updateTechnician);
router.delete("/:id", auth, deleteTechnician);
module.exports = router;

