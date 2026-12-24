require("dotenv").config();

const { createApp } = require("./app");
const { connectDatabase } = require("./config/database");

async function start() {
  const { MONGODB_URI, PORT = 5000, CLIENT_URL = "http://localhost:5173" } =
    process.env;
  if (!MONGODB_URI) {
    throw new Error("MONGODB_URI must be set in server/.env.");
  }

  await connectDatabase(MONGODB_URI);
  const server = createApp({ clientUrl: CLIENT_URL }).listen(PORT, () => {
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
