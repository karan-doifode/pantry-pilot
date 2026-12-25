const express = require("express");
const mongoose = require("mongoose");
const { PantryItem } = require("../models/PantryItem");
const { pantryItemInput } = require("../validation/pantryItem");

const router = express.Router();

function validateId(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: "Invalid item ID." });
  }
  next();
}

router.get("/", async (req, res, next) => {
  try {
    const items = await PantryItem.find({ user: req.user._id })
      .sort({ name: 1 })
      .lean();
    res.json(items);
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  const parsed = pantryItemInput.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Please check the item details.",
      details: parsed.error.issues.map(({ path, message }) => ({
        field: path.join("."),
        message,
      })),
    });
  }

  try {
    const item = await PantryItem.create({
      ...parsed.data,
      user: req.user._id,
    });
    res.status(201).json(item);
  } catch (error) {
    next(error);
  }
});

router.put("/:id", validateId, async (req, res, next) => {
  const parsed = pantryItemInput.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Please check the item details.",
      details: parsed.error.issues.map(({ path, message }) => ({
        field: path.join("."),
        message,
      })),
    });
  }

  try {
    const item = await PantryItem.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      parsed.data,
      { returnDocument: "after", runValidators: true }
    );
    if (!item) {
      return res.status(404).json({ error: "Item not found." });
    }
    res.json(item);
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", validateId, async (req, res, next) => {
  try {
    const item = await PantryItem.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!item) {
      return res.status(404).json({ error: "Item not found." });
    }
    res.status(204).end();
  } catch (error) {
    next(error);
  }
});

module.exports = router;
