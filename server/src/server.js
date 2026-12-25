require("dotenv").config();

const { createApp } = require("./app");
const { connectDatabase } = require("./config/database");

async function start() {
  const {
    MONGODB_URI,
    JWT_SECRET,
    PORT = 5000,
    CLIENT_URL = "http://localhost:5173",
  } = process.env;
  if (!MONGODB_URI) {
    throw new Error("MONGODB_URI must be set in server/.env.");
  }
  if (!JWT_SECRET || Buffer.byteLength(JWT_SECRET, "utf8") < 32) {
    throw new Error("JWT_SECRET must contain at least 32 bytes.");
  }

  await connectDatabase(MONGODB_URI);
  const server = createApp({
    clientUrl: CLIENT_URL,
    jwtSecret: JWT_SECRET,
  }).listen(PORT, () => {
    console.log(`Pantry Pilot API listening on http://localhost:${PORT}`);
  });

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => {
      server.close(async () => {
        const mongoose = require("mongoose");
        await mongoose.disconnect();
        process.exit(0);
      });
    });
  }
}

start().catch((error) => {
  console.error("Could not start Pantry Pilot API:", error);
  process.exitCode = 1;
});
