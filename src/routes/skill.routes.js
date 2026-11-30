const express = require("express");
const auth = require("../middleware/auth");
const { createSkill, getSkills, getSkillById, updateSkill, deleteSkill } = require("../controllers/skill.controller");

const router = express.Router();
router.post("/", auth, createSkill);
router.get("/", auth, getSkills);
router.get("/:id", auth, getSkillById);
router.put("/:id", auth, updateSkill);
router.delete("/:id", auth, deleteSkill);
module.exports = router;

