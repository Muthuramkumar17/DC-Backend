require("dotenv").config();

const mongoose = require("mongoose");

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

    console.log("🌱 Seeding Started...");

    // Roles
    for (const roleData of seedData.roles) {
      await Role.findOneAndUpdate(
        {
          roleName: roleData.roleName,
        },
        roleData,
        {
          upsert: true,
          returnDocument: "after",
        }
      );
    }

    console.log("✅ Roles Seeded");

    // Admin Role
    const adminRole = await Role.findOne({
      roleName: "Admin",
    });

    // Admin User
    const existingAdmin =
      await User.findOne({
        email: seedData.adminUser.email,
      });

    if (!existingAdmin) {
      await User.create({
        email: seedData.adminUser.email,
        password: seedData.adminUser.password,
        roleId: adminRole._id,
      });

      console.log(
        "✅ Admin User Created"
      );
    } else {
      console.log(
        "ℹ️ Admin User Already Exists"
      );
    }

    for (const paymentMethod of seedData.paymentMethods) {
      await upsertSeedItem(
        PaymentMethod,
        { methodName: paymentMethod.methodName },
        paymentMethod
      );
    }
    console.log("✅ Payment Methods Seeded");

    for (const timeSlot of seedData.timeSlots) {
      await upsertSeedItem(
        TimeSlot,
        { name: timeSlot.name },
        timeSlot
      );
    }
    console.log("✅ Time Slots Seeded");

    for (const skill of seedData.skills) {
      await upsertSeedItem(
        Skill,
        { skillName: skill.skillName },
        skill
      );
    }
    console.log("✅ Skills Seeded");

    const installationSkill = await Skill.findOne({
      skillName: "Installation",
      isActive: true,
    });
    if (!installationSkill) {
      throw new Error('Active "Installation" skill not found while seeding variants');
    }

    for (const tax of seedData.taxes) {
      await upsertSeedItem(
        Tax,
        { state: tax.state, city: tax.city },
        tax
      );
    }
    console.log("✅ Taxes Seeded");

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
    console.log("✅ Products Seeded");

    for (const attributeData of seedData.productAttributes) {
      const product = await Product.findOne({
        productName: attributeData.productName,
      });

      if (!product) {
        throw new Error(
          `Product "${attributeData.productName}" not found while seeding attributes`
        );
      }

      await upsertSeedItem(
        ProductAttribute,
        {
          productId: product._id,
          attributeName: attributeData.attributeName,
        },
        attributeData
      );
    }
    console.log("✅ Product Attributes Seeded");

    for (const valueData of seedData.productAttributeValues) {
      const attribute = await ProductAttribute.findOne({
        attributeName: valueData.attributeName,
      });

      if (!attribute) {
        throw new Error(
          `Attribute "${valueData.attributeName}" not found while seeding values`
        );
      }

      await upsertSeedItem(
        ProductAttributeValue,
        {
          attributeId: attribute._id,
          value: valueData.value,
        },
        valueData
      );
    }
    console.log("✅ Product Attribute Values Seeded");

    const variantDurations = new Map([
      ["Hanger", 60],
      ["Shoe Rack", 60],
      ["Mosquito Net", 120],
    ]);
    const dummyVariantPrice = 1000;
    const productsForVariants = await Product.find({
      productName: { $in: Array.from(variantDurations.keys()) },
    });
    let variantsSeeded = 0;
    let pricingsSeeded = 0;

    for (const product of productsForVariants) {
      const attributes = await ProductAttribute.find({
        productId: product._id,
        isActive: true,
      });

      if (attributes.length === 0) {
        throw new Error(
          `No active attributes found for "${product.productName}" while seeding variants`
        );
      }

      let combinations = [[]];

      for (const attribute of attributes) {
        const values = await ProductAttributeValue.find({
          attributeId: attribute._id,
          isActive: true,
        });

        if (values.length === 0) {
          throw new Error(
            `No active values found for attribute "${attribute.attributeName}" while seeding variants`
          );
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
        const variantKey = generateVariantKey(variantCombination);

        const variant = await ProductVariant.findOneAndUpdate(
          { variantKey },
          {
            $set: {
              productId: product._id,
              variantCombination,
              skillIds: [installationSkill._id],
              durationMinutes: variantDurations.get(product.productName),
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
            price: dummyVariantPrice,
            isActive: true,
          }
        );

        variantsSeeded += 1;
        pricingsSeeded += 1;
      }
    }

    console.log(`✅ ${variantsSeeded} Product Variants Seeded`);
    console.log(`✅ ${pricingsSeeded} Product Variant Prices Seeded`);

    console.log(
      "🎉 Seeding Completed Successfully"
    );

    process.exit(0);
  } catch (error) {
    console.error(
      "❌ Seeder Error:",
      error.message
    );

    process.exit(1);
  }
};

seed();