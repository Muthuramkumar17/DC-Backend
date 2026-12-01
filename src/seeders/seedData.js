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
    email: "admin@mkpl.com",
    password: "Admin@123",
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
      name: "09:00 AM - 11:00 AM",
      startTime: "09:00",
      endTime: "11:00",
    },
    {
      name: "11:00 AM - 01:00 PM",
      startTime: "11:00",
      endTime: "13:00",
    },
    {
      name: "02:00 PM - 04:00 PM",
      startTime: "14:00",
      endTime: "16:00",
    },
    {
      name: "04:00 PM - 06:00 PM",
      startTime: "16:00",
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
      skillName: "Maintenance",
      description: "Maintenance Services",
      displayOrder: 3,
    },
    {
      skillName: "Site Visit",
      description: "On-site assessment and measurement",
      displayOrder: 4,
    },
  ],

  taxes: [
    {
      state: "Tamil Nadu",
      city: "Chennai",
      cgstRate: 9,
      sgstRate: 9,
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
  ],

  productAttributes: [
    // Hanger Attributes
    {
      productName: "Hanger",
      attributeName: "Grade",
      displayOrder: 1,
      isRequired: true,
    },
    {
      productName: "Hanger",
      attributeName: "Size",
      displayOrder: 2,
      isRequired: true,
    },
    {
      productName: "Hanger",
      attributeName: "Line Count",
      displayOrder: 3,
      isRequired: true,
    },

    // Shoe Rack Attributes
    {
      productName: "Shoe Rack",
      attributeName: "Shelf Count",
      displayOrder: 1,
      isRequired: true,
    },
    {
      productName: "Shoe Rack",
      attributeName: "Colour",
      displayOrder: 2,
      isRequired: true,
    },
  ],

  productAttributeValues: [
    // Grade
    {
      attributeName: "Grade",
      value: "304 SS",
      displayOrder: 1,
    },
    {
      attributeName: "Grade",
      value: "202 SS",
      displayOrder: 2,
    },

    // Size
    {
      attributeName: "Size",
      value: "8 Ft",
      displayOrder: 1,
    },
    {
      attributeName: "Size",
      value: "7 Ft",
      displayOrder: 2,
    },
    {
      attributeName: "Size",
      value: "6 Ft",
      displayOrder: 3,
    },
    {
      attributeName: "Size",
      value: "5 Ft",
      displayOrder: 4,
    },
    {
      attributeName: "Size",
      value: "4 Ft",
      displayOrder: 5,
    },

    // Line Count
    {
      attributeName: "Line Count",
      value: "6 Lines",
      displayOrder: 1,
    },
    {
      attributeName: "Line Count",
      value: "3 Lines",
      displayOrder: 2,
    },

    // Shelf Count
    {
      attributeName: "Shelf Count",
      value: "5 Shelves",
      displayOrder: 1,
    },
    {
      attributeName: "Shelf Count",
      value: "4 Shelves",
      displayOrder: 2,
    },
    {
      attributeName: "Shelf Count",
      value: "3 Shelves",
      displayOrder: 3,
    },

    // Colour
    {
      attributeName: "Colour",
      value: "Ivory",
      displayOrder: 1,
    },
    {
      attributeName: "Colour",
      value: "Brown",
      displayOrder: 2,
    },
  ],
};