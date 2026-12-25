const bcrypt = require("bcryptjs");
const express = require("express");
const jwt = require("jsonwebtoken");
const { User } = require("../models/User");
const { createRequireAuth } = require("../middleware/requireAuth");
const { credentialsInput } = require("../validation/auth");

function createAuthRouter({ jwtSecret, jwtExpiresIn }) {
  const router = express.Router();
  const requireAuth = createRequireAuth(jwtSecret);

  function createSession(user, res, statusCode = 200) {
    const userId = user._id.toString();
    const token = jwt.sign({ sub: userId }, jwtSecret, {
      algorithm: "HS256",
      expiresIn: jwtExpiresIn,
    });
    res.status(statusCode).json({
      token,
      user: { id: userId, email: user.email },
    });
  }

  router.post("/register", async (req, res, next) => {
    const parsed = credentialsInput.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Please enter a valid email and a password of at least 12 characters.",
      });
    }

    try {
      const existing = await User.findOne({ email: parsed.data.email })
        .select("_id")
        .lean();
      if (existing) {
        return res.status(409).json({ error: "An account already uses that email." });
      }

      const passwordHash = await bcrypt.hash(parsed.data.password, 12);
      const user = await User.create({
        email: parsed.data.email,
        passwordHash,
      });
      createSession(user, res, 201);
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ error: "An account already uses that email." });
      }
      next(error);
    }
  });

  router.post("/login", async (req, res, next) => {
    const parsed = credentialsInput.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: "Please enter a valid email and password.",
      });
    }

    try {
      const user = await User.findOne({ email: parsed.data.email }).select(
        "+passwordHash"
      );
      if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
        return res.status(401).json({ error: "Email or password is incorrect." });
      }
      createSession(user, res);
    } catch (error) {
      next(error);
    }
  });

  router.get("/me", requireAuth, (req, res) => {
    res.json({
      user: { id: req.user._id.toString(), email: req.user.email },
    });
  });

  return router;
}

module.exports = { createAuthRouter };
