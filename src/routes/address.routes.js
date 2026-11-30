const express = require("express");

const auth = require("../middleware/auth");

const {
  createAddress,
  getAddresses,
  getAddressById,
  updateAddress,
  deleteAddress,
} = require("../controllers/address.controller");

const router = express.Router();

router.post(
  "/",
  auth,
  createAddress
);

router.get(
  "/",
  auth,
  getAddresses
);

router.get(
  "/:id",
  auth,
  getAddressById
);

router.put(
  "/:id",
  auth,
  updateAddress
);

router.delete(
  "/:id",
  auth,
  deleteAddress
);

module.exports = router;