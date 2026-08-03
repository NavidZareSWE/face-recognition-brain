import request from "supertest";
import createApp from "../app.js";

// ─────────────────────────────────────────────
//  Mock db chain for signInHandler:
//
//  db("login")
//    .join(...)
//    .whereRaw(...)
//    .select(...)
//    .first()           ← the only call that returns a Promise
// ─────────────────────────────────────────────
const mockFirst = jest.fn();

const mockChain = {
  join: jest.fn().mockReturnThis(),
  whereRaw: jest.fn().mockReturnThis(),
  select: jest.fn().mockReturnThis(),
  first: mockFirst,
};

const mockDb = jest.fn().mockReturnValue(mockChain);
mockDb.raw = jest.fn().mockReturnValue("__raw__");

const mockBcrypt = {
  compare: jest.fn(),
};

const app = createApp(mockDb, mockBcrypt);

// ─────────────────────────────────────────────
//  Fixture
// ─────────────────────────────────────────────
const mockAccount = {
  id: 1,
  name: "Test User",
  email: "test@test.com",
  entries: 5,
  joined: new Date("2024-01-01").toISOString(),
  hash: "$2b$10$hashedpassword",
};

// clearAllMocks resets call history but preserves mockReturnThis /
// mockReturnValue implementations, so mock chains stay intact.
beforeEach(() => {
  jest.clearAllMocks();
});

describe("POST /signin", () => {
  it("returns 200 with user object (hash stripped) on valid credentials", async () => {
    mockFirst.mockResolvedValueOnce(mockAccount);
    mockBcrypt.compare.mockResolvedValueOnce(true);

    const res = await request(app)
      .post("/signin")
      .send({ email: "test@test.com", password: "correct_password" });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.user).toHaveProperty("id", 1);
    expect(res.body.user).toHaveProperty("email", "test@test.com");
    // Hash must never be exposed to the client
    expect(res.body.user).not.toHaveProperty("hash");
  });

  it("returns 400 when email field is missing", async () => {
    const res = await request(app)
      .post("/signin")
      .send({ password: "password123" });

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe("MISSING_FIELDS");
  });

  it("returns 400 when password field is missing", async () => {
    const res = await request(app)
      .post("/signin")
      .send({ email: "test@test.com" });

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe("MISSING_FIELDS");
  });

  it("returns 400 on wrong password", async () => {
    mockFirst.mockResolvedValueOnce(mockAccount);
    mockBcrypt.compare.mockResolvedValueOnce(false);

    const res = await request(app)
      .post("/signin")
      .send({ email: "test@test.com", password: "wrong_password" });

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("returns 400 when email is not registered (same error as wrong password)", async () => {
    // Controller uses a dummy hash when account is not found to prevent
    // timing-based account enumeration attacks — compare still runs.
    mockFirst.mockResolvedValueOnce(undefined);
    mockBcrypt.compare.mockResolvedValueOnce(false);

    const res = await request(app)
      .post("/signin")
      .send({ email: "nobody@test.com", password: "password123" });

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("returns 500 on database error", async () => {
    mockFirst.mockRejectedValueOnce(new Error("Connection terminated unexpectedly"));

    const res = await request(app)
      .post("/signin")
      .send({ email: "test@test.com", password: "password123" });

    expect(res.statusCode).toBe(500);
    expect(res.body.error.code).toBe("DB_ERROR");
  });
});
