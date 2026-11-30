const jwt = require("jsonwebtoken");

const User = require("../models/User.js");

const {
  successResponse,
  errorResponse,
} = require("../utils/response.js");

const register = async (req, res) => {
  try {
    const {
      email,
      password,
      roleId,
    } = req.body;

    const existingUser = await User.findOne({
      email,
    });

    if (existingUser) {
      return errorResponse(
        res,
        "User already exists",
        400
      );
    }

    const user = await User.create({
      email,
      password,
      roleId,
    });

    return successResponse(
      res,
      user,
      "User registered successfully",
      201
    );
  } catch (error) {
    return errorResponse(
      res,
      error.message
    );
  }
};

const login = async (req, res) => {
  try {
    const {
      email,
      password,
    } = req.body;

    const user = await User.findOne({
      email,
    })
      .select("+password")
      .populate("roleId");

    if (!user) {
      return errorResponse(
        res,
        "Invalid credentials",
        401
      );
    }

    const isMatch =
      await user.comparePassword(
        password
      );

    if (!isMatch) {
      return errorResponse(
        res,
        "Invalid credentials",
        401
      );
    }

    user.lastLoginAt = new Date();

    await user.save();

    const token = jwt.sign(
      {
        userId: user._id,
        roleId: user.roleId?._id,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "7d",
      }
    );

    return successResponse(
      res,
      {
        token,
        user,
      },
      "Login successful"
    );
  } catch (error) {
    return errorResponse(
      res,
      error.message
    );
  }
};

const getProfile = async (
  req,
  res
) => {
  try {
    const user = await User.findById(
      req.user.userId
    ).populate("roleId");

    return successResponse(
      res,
      user,
      "Profile fetched successfully"
    );
  } catch (error) {
    return errorResponse(
      res,
      error.message
    );
  }
};

module.exports = {
  register,
  login,
  getProfile,
};