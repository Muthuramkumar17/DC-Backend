const express = require("express");

const {
  register,
  login,
  getProfile,
} = require("../controllers/auth.controller.js");

const auth = require("../middleware/auth.js");

const router = express.Router();

router.post("/register", register);

router.post("/login", login);

router.get("/profile", auth, getProfile);

module.exports = router;