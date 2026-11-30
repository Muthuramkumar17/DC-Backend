const jwt = require("jsonwebtoken");

const {
  errorResponse,
} = require("../utils/response.js");

const auth = async (req, res, next) => {
  try {
    const authHeader =
      req.headers.authorization;

    if (!authHeader) {
      return errorResponse(
        res,
        "Access denied. Token missing.",
        401
      );
    }

    const token = authHeader.startsWith(
      "Bearer "
    )
      ? authHeader.split(" ")[1]
      : authHeader;

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    req.user = decoded;

    next();
  } catch (error) {
    return errorResponse(
      res,
      "Invalid or expired token",
      401
    );
  }
};

module.exports = auth;