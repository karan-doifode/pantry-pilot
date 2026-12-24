const mongoose = require("mongoose");
const os = require("node:os");
const { MongoMemoryServer } = require("mongodb-memory-server");
const request = require("supertest");
const { createApp } = require("../src/app");

let mongo;
let app;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri(), { runtimeAdapters: { os } });
  app = createApp();
});

afterEach(async () => {
  if (mongoose.connection.db) {
    await mongoose.connection.db.dropDatabase();
  }
});

afterAll(async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongo) {
    await mongo.stop();
  }
});

const validItem = {
  name: "  Brown rice ",
  category: "Pantry",
  quantity: 2,
  unit: "kg",
  lowStockAt: 0.5,
  expiryDate: "",
};

test("creates an item, returns it in the inventory, updates and deletes it", async () => {
  const created = await request(app)
    .post("/api/items")
    .send(validItem)
    .expect(201);
  expect(created.body.name).toBe("Brown rice");
  expect(created.body.expiryDate).toBeNull();

  const listed = await request(app).get("/api/items").expect(200);
  expect(listed.body).toHaveLength(1);

  const updated = await request(app)
    .put(`/api/items/${created.body._id}`)
    .send({ ...validItem, name: "Jasmine rice", quantity: 3 })
    .expect(200);
  expect(updated.body.name).toBe("Jasmine rice");
  expect(updated.body.quantity).toBe(3);

  await request(app).delete(`/api/items/${created.body._id}`).expect(204);
  expect((await request(app).get("/api/items").expect(200)).body).toHaveLength(
    0
  );
});

test("rejects invalid input and reports missing records", async () => {
  await request(app)
    .post("/api/items")
    .send({ ...validItem, quantity: -1 })
    .expect(400);

  await request(app)
    .post("/api/items")
    .send({ ...validItem, expiryDate: "2025-02-31" })
    .expect(400);

  await request(app).get("/api/items/not-an-id").expect(404);
  await request(app).put("/api/items/not-an-id").send(validItem).expect(400);
});
