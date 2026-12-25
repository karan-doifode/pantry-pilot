const mongoose = require("mongoose");

const categories = [
  "Produce",
  "Dairy",
  "Bakery",
  "Pantry",
  "Frozen",
  "Snacks",
  "Other",
];
const units = ["pieces", "g", "kg", "ml", "L", "packs"];

const pantryItemSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    category: { type: String, required: true, enum: categories },
    quantity: { type: Number, required: true, min: 0, max: 999999 },
    unit: { type: String, required: true, enum: units },
    lowStockAt: { type: Number, required: true, min: 0, max: 999999 },
    expiryDate: { type: Date, default: null },
  },
  { timestamps: true }
);

pantryItemSchema.index({ user: 1, name: 1 });

module.exports = {
  PantryItem: mongoose.model("PantryItem", pantryItemSchema),
  categories,
  units,
};
