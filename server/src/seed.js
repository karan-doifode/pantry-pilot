require("dotenv").config();

const mongoose = require("mongoose");
const { connectDatabase } = require("./config/database");
const { PantryItem } = require("./models/PantryItem");
const { User } = require("./models/User");

async function seed() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI must be set in server/.env.");
  }
  if (!process.env.SEED_EMAIL) {
    throw new Error("SEED_EMAIL must match an existing Pantry Pilot account.");
  }

  await connectDatabase(process.env.MONGODB_URI);
  const user = await User.findOne({
    email: process.env.SEED_EMAIL.trim().toLowerCase(),
  }).select("_id email");
  if (!user) {
    throw new Error("No Pantry Pilot account found for SEED_EMAIL.");
  }

  const existingCount = await PantryItem.countDocuments({ user: user._id });
  if (existingCount > 0) {
    console.log(`Seed skipped: ${existingCount} pantry items already exist for this account.`);
    return;
  }

  await PantryItem.insertMany([
    {
      user: user._id,
      name: "Avocados",
      category: "Produce",
      quantity: 2,
      unit: "pieces",
      lowStockAt: 1,
      expiryDate: new Date(Date.now() + 2 * 86400000),
    },
    {
      user: user._id,
      name: "Rolled oats",
      category: "Pantry",
      quantity: 1,
      unit: "kg",
      lowStockAt: 0.5,
    },
    {
      user: user._id,
      name: "Whole milk",
      category: "Dairy",
      quantity: 0,
      unit: "L",
      lowStockAt: 1,
    },
    {
      user: user._id,
      name: "Sourdough bread",
      category: "Bakery",
      quantity: 1,
      unit: "packs",
      lowStockAt: 1,
      expiryDate: new Date(Date.now() + 5 * 86400000),
    },
  ]);
  console.log(`Added four sample pantry items for ${user.email}.`);
}

seed()
  .catch((error) => {
    console.error("Could not seed pantry items:", error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
