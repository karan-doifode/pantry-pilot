const { z } = require("zod");
const { categories, units } = require("../models/PantryItem");

const pantryItemInput = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(80),
    category: z.enum(categories),
    quantity: z.number().finite().min(0).max(999999),
    unit: z.enum(units),
    lowStockAt: z.number().finite().min(0).max(999999),
    expiryDate: z
      .union([z.literal(""), z.iso.date()])
      .optional()
      .transform((value) => (value ? new Date(`${value}T00:00:00.000Z`) : null)),
  })
  .strict();

module.exports = { pantryItemInput };
