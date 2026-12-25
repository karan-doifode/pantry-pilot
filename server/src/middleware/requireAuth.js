const jwt = require("jsonwebtoken");
const { User } = require("../models/User");

function createRequireAuth(jwtSecret) {
  return async (req, res, next) => {
    const [scheme, token] = (req.get("authorization") || "").split(" ");
    if (scheme !== "Bearer" || !token) {
      return res.status(401).json({ error: "Please sign in to continue." });
    }

    try {
      const payload = jwt.verify(token, jwtSecret, { algorithms: ["HS256"] });
      if (typeof payload === "string" || typeof payload.sub !== "string") {
        return res.status(401).json({ error: "Your session is invalid." });
      }

      const user = await User.findById(payload.sub)
        .select("_id email")
        .lean();
      if (!user) {
        return res.status(401).json({ error: "Your session is no longer valid." });
      }

      req.user = user;
      next();
    } catch (error) {
      if (
        error.name === "JsonWebTokenError" ||
        error.name === "TokenExpiredError" ||
        error.name === "NotBeforeError"
      ) {
        return res.status(401).json({ error: "Your session is invalid or expired." });
      }
      next(error);
    }
  };
}

module.exports = { createRequireAuth };
