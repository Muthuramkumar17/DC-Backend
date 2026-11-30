const Address = require("../models/Address.js");

const {
  successResponse,
  errorResponse,
} = require("../utils/response.js");

// Create Address
const createAddress = async (req, res) => {
  try {
    const address = await Address.create({
      ...req.body,
      createdBy: req.user?.userId || null,
    });

    return successResponse(
      res,
      address,
      "Address created successfully",
      201
    );
  } catch (error) {
    return errorResponse(
      res,
      error.message
    );
  }
};

// Get All Addresses
const getAddresses = async (req, res) => {
  try {
    const addresses = await Address.find()
      .populate(
        "customer",
        "customerCode fullName mobile"
      )
      .sort({ createdAt: -1 });

    return successResponse(
      res,
      addresses,
      "Addresses fetched successfully"
    );
  } catch (error) {
    return errorResponse(
      res,
      error.message
    );
  }
};

// Get Address By Id
const getAddressById = async (
  req,
  res
) => {
  try {
    const address =
      await Address.findById(req.params.id)
        .populate(
          "customer",
          "customerCode fullName mobile"
        );

    if (!address) {
      return errorResponse(
        res,
        "Address not found",
        404
      );
    }

    return successResponse(
      res,
      address,
      "Address fetched successfully"
    );
  } catch (error) {
    return errorResponse(
      res,
      error.message
    );
  }
};

// Update Address
const updateAddress = async (
  req,
  res
) => {
  try {
    const address =
      await Address.findByIdAndUpdate(
        req.params.id,
        {
          ...req.body,
          updatedBy:
            req.user?.userId || null,
        },
        {
          new: true,
          runValidators: true,
        }
      );

    if (!address) {
      return errorResponse(
        res,
        "Address not found",
        404
      );
    }

    return successResponse(
      res,
      address,
      "Address updated successfully"
    );
  } catch (error) {
    return errorResponse(
      res,
      error.message
    );
  }
};

// Delete Address
const deleteAddress = async (
  req,
  res
) => {
  try {
    const address =
      await Address.findByIdAndUpdate(
        req.params.id,
        {
          isActive: false,
          updatedBy:
            req.user?.userId || null,
        },
        {
          new: true,
        }
      );

    if (!address) {
      return errorResponse(
        res,
        "Address not found",
        404
      );
    }

    return successResponse(
      res,
      address,
      "Address deleted successfully"
    );
  } catch (error) {
    return errorResponse(
      res,
      error.message
    );
  }
};

module.exports = {
  createAddress,
  getAddresses,
  getAddressById,
  updateAddress,
  deleteAddress,
};