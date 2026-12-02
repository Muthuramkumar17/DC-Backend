require("dotenv").config();

const connectDB = require("../config/db.js");

const Role = require("../models/Role.js");
const User = require("../models/User.js");
const PaymentMethod = require("../models/PaymentMethod.js");
const TimeSlot = require("../models/TimeSlot.js");
const Skill = require("../models/Skill.js");
const Tax = require("../models/Tax.js");
const Product = require("../models/Product.js");
const ProductAttribute = require("../models/ProductAttribute.js");
const ProductAttributeValue = require("../models/ProductAttributeValue.js");
const ProductVariant = require("../models/ProductVariant.js");
const ProductPricing = require("../models/ProductPricing.js");

const generateCounter = require("../utils/generateCounter.js");
const generateVariantKey = require("../utils/generateVariantKey.js");

const seedData = require("./seedData.js");

const upsertSeedItem = (Model, filter, data) =>
  Model.findOneAndUpdate(
    filter,
    { $set: data },
    {
      upsert: true,
      returnDocument: "after",
      runValidators: true,
    }
  );

const seed = async () => {
  try {
    await connectDB();

    console.log("Seeding started...");

    for (const roleData of seedData.roles) {
      await Role.findOneAndUpdate(
        { roleName: roleData.roleName },
        roleData,
        {
          upsert: true,
          returnDocument: "after",
        }
      );
    }
    console.log("Roles seeded");

    const adminRole = await Role.findOne({ roleName: "Admin" });
    const existingAdmin = await User.findOne({
      email: seedData.adminUser.email,
    });

    if (!existingAdmin) {
      await User.create({
        name: seedData.adminUser.name,
        email: seedData.adminUser.email,
        password: seedData.adminUser.password,
        roleId: adminRole._id,
      });
      console.log("Admin user created");
    } else {
      await User.updateOne(
        { _id: existingAdmin._id },
        { $set: { name: seedData.adminUser.name, roleId: adminRole._id } }
      );
      console.log("Admin user already exists");
    }

    for (const paymentMethod of seedData.paymentMethods) {
      await upsertSeedItem(
        PaymentMethod,
        { methodName: paymentMethod.methodName },
        paymentMethod
      );
    }
    console.log("Payment methods seeded");

    for (const timeSlot of seedData.timeSlots) {
      await upsertSeedItem(
        TimeSlot,
        { name: timeSlot.name },
        timeSlot
      );
    }
    console.log("Time slots seeded");

    for (const skill of seedData.skills) {
      await upsertSeedItem(
        Skill,
        { skillName: skill.skillName },
        skill
      );
    }
    console.log("Skills seeded");

    for (const tax of seedData.taxes) {
      await upsertSeedItem(
        Tax,
        { state: tax.state, city: tax.city },
        tax
      );
    }
    console.log("Taxes seeded");

    for (const productData of seedData.products) {
      const existingProduct = await Product.findOne({
        productName: productData.productName,
      });

      if (existingProduct) {
        await Product.updateOne(
          { _id: existingProduct._id },
          { $set: productData },
          { runValidators: true }
        );
      } else {
        await Product.create({
          ...productData,
          productCode: await generateCounter("product", "PROD"),
        });
      }
    }
    console.log("Products seeded");

    for (const productData of seedData.products.filter(
      (item) => item.requiresSiteVisit
    )) {
      const product = await Product.findOne({
        productName: productData.productName,
      });
      if (!product) {
        throw new Error(
          `Product "${productData.productName}" not found while disabling its default variant`
        );
      }

      const defaultVariant = await ProductVariant.findOne({
        productId: product._id,
        variantKey: `DEFAULT-${product._id}`,
        isActive: { $ne: false },
      });
      if (defaultVariant) {
        await ProductPricing.updateMany(
          {
            productVariantId: defaultVariant._id,
            isActive: { $ne: false },
          },
          { $set: { isActive: false } }
        );
        await ProductVariant.updateOne(
          { _id: defaultVariant._id },
          { $set: { isActive: false } }
        );
      }
    }

    for (const attributeData of seedData.productAttributes) {
      const product = await Product.findOne({
        productName: attributeData.productName,
      });

      if (!product) {
        throw new Error(
          `Product "${attributeData.productName}" not found while seeding attributes`
        );
      }

      const attribute = await upsertSeedItem(
        ProductAttribute,
        {
          productId: product._id,
          attributeName: attributeData.attributeName,
        },
        {
          productId: product._id,
          attributeName: attributeData.attributeName,
          displayOrder: attributeData.displayOrder,
          isRequired: attributeData.isRequired,
        }
      );

      for (const [index, value] of attributeData.values.entries()) {
        await upsertSeedItem(
          ProductAttributeValue,
          {
            attributeId: attribute._id,
            value,
          },
          {
            attributeId: attribute._id,
            value,
            displayOrder: index + 1,
          }
        );
      }
    }
    console.log("Product attributes and values seeded");

    const installationSkill = await Skill.findOne({
      skillName: "Installation",
      isActive: true,
    });
    if (!installationSkill) {
      throw new Error('Active "Installation" skill not found while seeding variants');
    }

    for (const pricingData of seedData.productVariantPricing) {
      const product = await Product.findOne({
        productName: pricingData.productName,
      });

      if (!product) {
        throw new Error(
          `Product "${pricingData.productName}" not found while seeding variants`
        );
      }

      const configuredAttributeData = seedData.productAttributes.filter(
        (attributeData) =>
          attributeData.productName === pricingData.productName
      );
      const attributes = [];
      for (const attributeData of configuredAttributeData) {
        const attribute = await ProductAttribute.findOne({
          productId: product._id,
          attributeName: attributeData.attributeName,
          isActive: true,
        });

        if (!attribute) {
          throw new Error(
            `Active attribute "${attributeData.attributeName}" not found while seeding variants`
          );
        }

        const values = await ProductAttributeValue.find({
          attributeId: attribute._id,
          value: { $in: attributeData.values },
          isActive: true,
        });
        if (values.length !== attributeData.values.length) {
          throw new Error(
            `Active values for "${attributeData.attributeName}" do not match the seed data`
          );
        }

        attributes.push({ attribute, values });
      }

      const attributeNamesById = new Map(
        attributes.map(({ attribute }) => [
          String(attribute._id),
          attribute.attributeName,
        ])
      );
      const valueNamesById = new Map();
      let combinations = [[]];

      for (const { attribute, values } of attributes) {
        for (const value of values) {
          valueNamesById.set(String(value._id), value.value);
        }

        combinations = combinations.flatMap((combination) =>
          values.map((value) => [
            ...combination,
            {
              attributeId: attribute._id,
              valueId: value._id,
            },
          ])
        );
      }

      for (const variantCombination of combinations) {
        const variantPrice = variantCombination.reduce(
          (total, item) => {
            const attributeName = attributeNamesById.get(
              String(item.attributeId)
            );
            const valueName = valueNamesById.get(String(item.valueId));
            const adjustment =
              pricingData.valuePriceAdjustments[attributeName]?.[valueName];

            if (!Number.isFinite(adjustment)) {
              throw new Error(
                `No sample price adjustment configured for "${attributeName}: ${valueName}"`
              );
            }

            return total + adjustment;
          },
          pricingData.basePrice
        );
        const generatedVariantKey =
          generateVariantKey(variantCombination);
        const variantKey = generatedVariantKey;

        const variant = await ProductVariant.findOneAndUpdate(
          { variantKey },
          {
            $set: {
              productId: product._id,
              variantCombination,
              skillIds: [installationSkill._id],
              durationMinutes: pricingData.durationMinutes,
              isActive: true,
            },
            $setOnInsert: { variantKey },
          },
          {
            upsert: true,
            returnDocument: "after",
            runValidators: true,
          }
        );

        if (!variant) {
          throw new Error(
            `Failed to seed variant "${variantKey}" for "${product.productName}"`
          );
        }

        await upsertSeedItem(
          ProductPricing,
          {
            productVariantId: variant._id,
            taxId: null,
          },
          {
            productVariantId: variant._id,
            price: variantPrice,
            isActive: true,
          }
        );
      }
    }
    console.log("Product variants and sample prices seeded");

    console.log("Seeding completed successfully");

    process.exit(0);
  } catch (error) {
    console.error("Seeder error:", error.message);
    process.exit(1);
  }
};

seed();
