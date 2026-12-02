module.exports = {
  roles: [
    {
      roleName: "Admin",
      description: "System Administrator",
      canView: true,
      canCreate: true,
      canUpdate: true,
      canDelete: true,
    },
    {
      roleName: "Manager",
      description: "Operations Manager",
      canView: true,
      canCreate: true,
      canUpdate: true,
      canDelete: false,
    },
    {
      roleName: "Technician",
      description: "Field Technician",
      canView: true,
      canCreate: false,
      canUpdate: true,
      canDelete: false,
    },
  ],

  adminUser: {
    name: "Admin manager",
    email: "test@gmail.com",
    password: "Test@123",
  },

  paymentMethods: [
    {
      methodName: "Cash",
      description: "Cash Payment",
      displayOrder: 1,
    },
    {
      methodName: "UPI",
      description: "UPI Payment",
      displayOrder: 2,
    },
    {
      methodName: "Bank Transfer",
      description: "Bank Transfer",
      displayOrder: 3,
    },
    {
      methodName: "Credit Card",
      description: "Credit Card",
      displayOrder: 4,
    },
    {
      methodName: "Debit Card",
      description: "Debit Card",
      displayOrder: 5,
    },
  ],

  timeSlots: [
    {
      name: "08:00 AM - 06:00 PM",
      startTime: "08:00",
      endTime: "18:00",
    },
  ],

  skills: [
    {
      skillName: "Installation",
      description: "Product Installation",
      displayOrder: 1,
    },
    {
      skillName: "Cleaning",
      description: "Cleaning Services",
      displayOrder: 2,
    },
    {
      skillName: "Site Visit",
      description: "On-site assessment and measurement",
      displayOrder: 3,
    },
  ],

  taxes: [
    {
      state: "Karnataka",
      city: "Bengaluru",
      cgstRate: 9,
      sgstRate: 9,
      displayOrder: 1,
    },
  ],

  products: [
    {
      productName: "Hanger",
      description: "Hanger Installation",
      displayOrder: 1,
    },
    {
      productName: "Shoe Rack",
      description: "Shoe Rack Installation",
      displayOrder: 2,
    },
    {
      productName: "Mosquito Net",
      description: "Mosquito Net Installation",
      displayOrder: 3,
      requiresSiteVisit: true,
    },
  ],

  productAttributes: [
    {
      productName: "Hanger",
      attributeName: "Grade",
      displayOrder: 1,
      isRequired: true,
      values: ["304 SS", "202 SS"],
    },
    {
      productName: "Hanger",
      attributeName: "Size",
      displayOrder: 2,
      isRequired: true,
      values: ["8 Ft", "7 Ft", "6 Ft", "5 Ft", "4 Ft"],
    },
    {
      productName: "Hanger",
      attributeName: "Line Count",
      displayOrder: 3,
      isRequired: true,
      values: ["6 Lines", "3 Lines"],
    },
    {
      productName: "Shoe Rack",
      attributeName: "Shelf Count",
      displayOrder: 1,
      isRequired: true,
      values: ["5 Shelves", "4 Shelves", "3 Shelves"],
    },
    {
      productName: "Shoe Rack",
      attributeName: "Colour",
      displayOrder: 2,
      isRequired: true,
      values: ["Ivory", "Brown"],
    },
  ],

  productVariantPricing: [
    {
      productName: "Hanger",
      durationMinutes: 60,
      basePrice: 1000,
      valuePriceAdjustments: {
        Grade: {
          "304 SS": 300,
          "202 SS": 0,
        },
        Size: {
          "8 Ft": 400,
          "7 Ft": 300,
          "6 Ft": 200,
          "5 Ft": 100,
          "4 Ft": 0,
        },
        "Line Count": {
          "6 Lines": 200,
          "3 Lines": 0,
        },
      },
    },
    {
      productName: "Shoe Rack",
      durationMinutes: 60,
      basePrice: 1500,
      valuePriceAdjustments: {
        "Shelf Count": {
          "5 Shelves": 600,
          "4 Shelves": 300,
          "3 Shelves": 0,
        },
        Colour: {
          Ivory: 0,
          Brown: 100,
        },
      },
    },
  ],
};
