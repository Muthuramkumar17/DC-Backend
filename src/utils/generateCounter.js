const Counter = require("../models/Counter");

const generateCounter = async (
  moduleName,
  prefix,
  options = {}
) => {
  const counter = await Counter.findOneAndUpdate(
    { module: moduleName },
    { $inc: { sequenceValue: 1 } },
    {
      returnDocument: "after",
      upsert: true,
      ...options,
    }
  );

  return `${prefix}-${counter.sequenceValue}`;
};

module.exports = generateCounter;