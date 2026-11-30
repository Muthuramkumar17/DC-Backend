const Customer = require("../models/Customer.js");

const generateCounter = require("../utils/generateCounter.js");

const {
  successResponse,
  errorResponse,
} = require("../utils/response.js");

// Create Customer
const createCustomer = async (req, res) => {
  try {
    const {
      fullName,
      mobile,
      alternateMobile,
      email,
      notes,
    } = req.body;

    const customerCode =
      await generateCounter(
        "customer",
        "CUS"
      );

    const customer =
      await Customer.create({
        customerCode,
        fullName,
        mobile,
        alternateMobile,
        email,
        notes,
        createdBy:
          req.user?.userId || null,
      });

    return successResponse(
      res,
      customer,
      "Customer created successfully",
      201
    );
  } catch (error) {
    return errorResponse(
      res,
      error.message
    );
  }
};

// Get All Customers
const getCustomers = async (
  req,
  res
) => {
  try {
    const customers =
      await Customer.find().sort({
        createdAt: -1,
      });

    return successResponse(
      res,
      customers,
      "Customers fetched successfully"
    );
  } catch (error) {
    return errorResponse(
      res,
      error.message
    );
  }
};

// Get Customer By Id
const getCustomerById = async (
  req,
  res
) => {
  try {
    const customer =
      await Customer.findById(
        req.params.id
      );

    if (!customer) {
      return errorResponse(
        res,
        "Customer not found",
        404
      );
    }

    return successResponse(
      res,
      customer,
      "Customer fetched successfully"
    );
  } catch (error) {
    return errorResponse(
      res,
      error.message
    );
  }
};

// Update Customer
const updateCustomer = async (
  req,
  res
) => {
  try {
    const customer =
      await Customer.findByIdAndUpdate(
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

    if (!customer) {
      return errorResponse(
        res,
        "Customer not found",
        404
      );
    }

    return successResponse(
      res,
      customer,
      "Customer updated successfully"
    );
  } catch (error) {
    return errorResponse(
      res,
      error.message
    );
  }
};

// Delete Customer
const deleteCustomer = async (
  req,
  res
) => {
  try {
    const customer =
      await Customer.findByIdAndUpdate(
        req.params.id,
        {
          isActive: false,
          updatedBy:
            req.user?.userId || null,
        },
        { new: true }
      );

    if (!customer) {
      return errorResponse(
        res,
        "Customer not found",
        404
      );
    }

    return successResponse(
      res,
      customer,
      "Customer deleted successfully"
    );
  } catch (error) {
    return errorResponse(
      res,
      error.message
    );
  }
};

module.exports = {
  createCustomer,
  getCustomers,
  getCustomerById,
  updateCustomer,
  deleteCustomer,
};