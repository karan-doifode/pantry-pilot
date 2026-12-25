const { z } = require("zod");

const credentialsInput = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z
      .string()
      .min(12, "Password must be at least 12 characters.")
      .max(128)
      .refine(
        (password) => Buffer.byteLength(password, "utf8") <= 72,
        "Password must be at most 72 UTF-8 bytes."
      ),
  })
  .strict();

module.exports = { credentialsInput };
