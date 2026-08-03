import request from "supertest";
import createApp from "../app.js";

// ─────────────────────────────────────────────
//  Mock db chain for profileHandler:
//
//  db("users").where({ id }).select("*").first()
// ─────────────────────────────────────────────
const mockFirst = jest.fn();

const mockChain = {
  where: jest.fn().mockReturnThis(),
  select: jest.fn().mockReturnThis(),
  first: mockFirst,
};

const mockDb = jest.fn().mockReturnValue(mockChain);

const app = createApp(mockDb, {});

// ─────────────────────────────────────────────
//  Fixture
// ─────────────────────────────────────────────
const mockUser = {
  id: 1,
  name: "Test User",
  email: "test@test.com",
  entries: 5,
  joined: new Date("2024-01-01").toISOString(),
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe("GET /profile/:id", () => {
  it("returns 200 with user profile for a valid id", async () => {
    mockFirst.mockResolvedValueOnce(mockUser);

    const res = await request(app).get("/profile/1");

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty("id", 1);
    expect(res.body).toHaveProperty("email", "test@test.com");
    // entries must always be a number — controller coerces NULL to 0
    expect(typeof res.body.entries).toBe("number");
  });

  it("returns 404 when user does not exist", async () => {
    mockFirst.mockResolvedValueOnce(undefined);

    const res = await request(app).get("/profile/999");

    expect(res.statusCode).toBe(404);
    expect(res.body.error.code).toBe("USER_NOT_FOUND");
  });

  it("returns 400 when id is a non-numeric string", async () => {
    const res = await request(app).get("/profile/abc");

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 when id is zero", async () => {
    const res = await request(app).get("/profile/0");

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 when id is negative", async () => {
    const res = await request(app).get("/profile/-5");

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 500 on database error", async () => {
    mockFirst.mockRejectedValueOnce(new Error("Connection terminated unexpectedly"));

    const res = await request(app).get("/profile/1");

    expect(res.statusCode).toBe(500);
    expect(res.body.error.code).toBe("DB_ERROR");
  });
});
