require("dotenv").config();

const mongoose = require("mongoose");
const { connectDatabase } = require("./config/database");
const { PantryItem } = require("./models/PantryItem");

async function seed() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI must be set in server/.env.");
  }

  await connectDatabase(process.env.MONGODB_URI);
  const existingCount = await PantryItem.countDocuments();
  if (existingCount > 0) {
    console.log(`Seed skipped: ${existingCount} pantry items already exist.`);
    return;
  }

  await PantryItem.insertMany([
    {
      name: "Avocados",
      category: "Produce",
      quantity: 2,
      unit: "pieces",
      lowStockAt: 1,
      expiryDate: new Date(Date.now() + 2 * 86400000),
    },
    {
      name: "Rolled oats",
      category: "Pantry",
      quantity: 1,
      unit: "kg",
      lowStockAt: 0.5,
    },
    {
      name: "Whole milk",
      category: "Dairy",
      quantity: 0,
      unit: "L",
      lowStockAt: 1,
    },
    {
      name: "Sourdough bread",
      category: "Bakery",
      quantity: 1,
      unit: "packs",
      lowStockAt: 1,
      expiryDate: new Date(Date.now() + 5 * 86400000),
    },
  ]);
  console.log("Added four sample pantry items.");
}

seed()
  .catch((error) => {
    console.error("Could not seed pantry items:", error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
