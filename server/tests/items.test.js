const mongoose = require("mongoose");
const os = require("node:os");
const { MongoMemoryServer } = require("mongodb-memory-server");
const request = require("supertest");
const { createApp } = require("../src/app");
const { PantryItem } = require("../src/models/PantryItem");
const { User } = require("../src/models/User");

let mongo;
let app;
const jwtSecret = "test-only-secret-that-is-at-least-32-bytes";

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri(), { runtimeAdapters: { os } });
  await Promise.all([PantryItem.init(), User.init()]);
});

beforeEach(() => {
  app = createApp({ jwtSecret });
});

afterEach(async () => {
  await Promise.all([PantryItem.deleteMany({}), User.deleteMany({})]);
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

async function register(email) {
  const response = await request(app)
    .post("/api/auth/register")
    .send({ email, password: "StrongTestPassword123!" })
    .expect(201);
  return response.body;
}

function authorization(token) {
  return { Authorization: `Bearer ${token}` };
}

test("creates an item, returns it in the inventory, updates and deletes it", async () => {
  await request(app).get("/api/items").expect(401);

  const registered = await register("  Pantry@example.com ");
  expect(registered.user.email).toBe("pantry@example.com");
  expect(registered.user).not.toHaveProperty("passwordHash");

  await request(app)
    .get("/api/auth/me")
    .set(authorization(registered.token))
    .expect(200);
  const login = await request(app)
    .post("/api/auth/login")
    .send({ email: "PANTRY@example.com", password: "StrongTestPassword123!" })
    .expect(200);

  const created = await request(app)
    .post("/api/items")
    .set(authorization(login.body.token))
    .send(validItem)
    .expect(201);
  expect(created.body.name).toBe("Brown rice");
  expect(created.body.expiryDate).toBeNull();
  expect(created.body.user).toBe(registered.user.id);

  const listed = await request(app)
    .get("/api/items")
    .set(authorization(login.body.token))
    .expect(200);
  expect(listed.body).toHaveLength(1);

  const updated = await request(app)
    .put(`/api/items/${created.body._id}`)
    .set(authorization(login.body.token))
    .send({ ...validItem, name: "Jasmine rice", quantity: 3 })
    .expect(200);
  expect(updated.body.name).toBe("Jasmine rice");
  expect(updated.body.quantity).toBe(3);

  await request(app)
    .delete(`/api/items/${created.body._id}`)
    .set(authorization(login.body.token))
    .expect(204);
  expect(
    (
      await request(app)
        .get("/api/items")
        .set(authorization(login.body.token))
        .expect(200)
    ).body
  ).toHaveLength(0);
});

test("rejects invalid input and reports missing records", async () => {
  const { token } = await register("validation@example.com");
  await request(app)
    .post("/api/items")
    .set(authorization(token))
    .send({ ...validItem, quantity: -1 })
    .expect(400);

  await request(app)
    .post("/api/items")
    .set(authorization(token))
    .send({ ...validItem, expiryDate: "2025-02-31" })
    .expect(400);

  await request(app)
    .get("/api/items/not-an-id")
    .set(authorization(token))
    .expect(404);
  await request(app)
    .put("/api/items/not-an-id")
    .set(authorization(token))
    .send(validItem)
    .expect(400);

  await request(app)
    .post("/api/auth/register")
    .send({ email: "bad-email", password: "short" })
    .expect(400);
  await request(app)
    .post("/api/auth/login")
    .send({ email: "validation@example.com", password: "WrongPassword123!" })
    .expect(401);
});

test("isolates each user's items and hides another user's records", async () => {
  const owner = await register("owner@example.com");
  const otherUser = await register("other@example.com");
  const created = await request(app)
    .post("/api/items")
    .set(authorization(owner.token))
    .send(validItem)
    .expect(201);

  const otherInventory = await request(app)
    .get("/api/items")
    .set(authorization(otherUser.token))
    .expect(200);
  expect(otherInventory.body).toHaveLength(0);

  await request(app)
    .put(`/api/items/${created.body._id}`)
    .set(authorization(otherUser.token))
    .send({ ...validItem, name: "Changed by another user" })
    .expect(404);
  await request(app)
    .delete(`/api/items/${created.body._id}`)
    .set(authorization(otherUser.token))
    .expect(404);

  const ownerInventory = await request(app)
    .get("/api/items")
    .set(authorization(owner.token))
    .expect(200);
  expect(ownerInventory.body).toHaveLength(1);
  expect(ownerInventory.body[0].name).toBe("Brown rice");
});

test("rejects duplicate registrations and invalid bearer tokens", async () => {
  const first = await register("duplicate@example.com");
  await request(app)
    .post("/api/auth/register")
    .send({ email: "DUPLICATE@example.com", password: "StrongTestPassword123!" })
    .expect(409);

  await request(app)
    .get("/api/auth/me")
    .set(authorization("not-a-real-token"))
    .expect(401);
  await request(app)
    .get("/api/items")
    .set(authorization(first.token))
    .expect(200);
});

test("limits authentication attempts by IP", async () => {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    await request(app)
      .post("/api/auth/login")
      .send({})
      .expect(400);
  }
  await request(app)
    .post("/api/auth/login")
    .send({})
    .expect(429);
});
