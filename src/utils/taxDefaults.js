const DEFAULT_CGST_RATE = 9;
const DEFAULT_SGST_RATE = 9;

const getTaxRates = (tax) => ({
  cgstRate: Number(tax?.cgstRate ?? DEFAULT_CGST_RATE),
  sgstRate: Number(tax?.sgstRate ?? DEFAULT_SGST_RATE),
});

module.exports = {
  DEFAULT_CGST_RATE,
  DEFAULT_SGST_RATE,
  getTaxRates,
};
