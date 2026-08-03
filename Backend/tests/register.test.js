import request from "supertest";
import createApp from "../app.js";

// ─────────────────────────────────────────────
//  Mock db for handleRegister:
//
//  db.transaction(async (trx) => {
//    const [login] = await trx("login").insert({}).returning("email");
//    const [created] = await trx("users").insert({}).returning([...]);
//    return created;
//  })
// ─────────────────────────────────────────────
const mockTransaction = jest.fn();
const mockDb = { transaction: mockTransaction };

const mockBcrypt = {
  hash: jest.fn(),
};

const app = createApp(mockDb, mockBcrypt);

// ─────────────────────────────────────────────
//  Fixtures
// ─────────────────────────────────────────────
const validBody = {
  name: "Test User",
  email: "test@test.com",
  password: "password123",
};

const mockCreatedUser = {
  id: 1,
  name: "Test User",
  email: "test@test.com",
  entries: 0,
  joined: new Date("2024-01-01").toISOString(),
};

/**
 * Returns a trx mock that resolves login and users inserts with the supplied
 * data. Kept as a factory so each test gets a fresh set of jest.fn() calls.
 */
const buildTrx = ({ loginReturn, usersReturn }) =>
  jest.fn().mockImplementation((table) => {
    if (table === "login") {
      return {
        insert: jest.fn().mockReturnValue({
          returning: jest.fn().mockResolvedValue(loginReturn),
        }),
      };
    }
    if (table === "users") {
      return {
        insert: jest.fn().mockReturnValue({
          returning: jest.fn().mockResolvedValue(usersReturn),
        }),
      };
    }
  });

beforeEach(() => {
  jest.clearAllMocks();
});

describe("POST /register", () => {
  it("returns 200 with newly created user on valid input", async () => {
    mockBcrypt.hash.mockResolvedValueOnce("$2b$10$hashedpw");

    mockTransaction.mockImplementationOnce(async (callback) =>
      callback(
        buildTrx({
          loginReturn: [{ email: "test@test.com" }],
          usersReturn: [mockCreatedUser],
        })
      )
    );

    const res = await request(app).post("/register").send(validBody);

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty("id", 1);
    expect(res.body).toHaveProperty("email", "test@test.com");
    expect(res.body).toHaveProperty("entries", 0);
  });

  it("returns 400 when name is missing", async () => {
    const res = await request(app)
      .post("/register")
      .send({ email: "test@test.com", password: "password123" });

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe("MISSING_FIELDS");
  });

  it("returns 400 when email is missing", async () => {
    const res = await request(app)
      .post("/register")
      .send({ name: "Test User", password: "password123" });

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe("MISSING_FIELDS");
  });

  it("returns 400 when password is missing", async () => {
    const res = await request(app)
      .post("/register")
      .send({ name: "Test User", email: "test@test.com" });

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe("MISSING_FIELDS");
  });

  it("returns 400 when name is an empty string", async () => {
    const res = await request(app)
      .post("/register")
      .send({ name: "   ", email: "test@test.com", password: "password123" });

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe("MISSING_FIELDS");
  });

  it("returns 409 when email is already registered", async () => {
    mockBcrypt.hash.mockResolvedValueOnce("$2b$10$hashedpw");

    const pgError = new Error("duplicate key value violates unique constraint");
    pgError.code = "23505";
    pgError.constraint = "login_email_key";
    mockTransaction.mockRejectedValueOnce(pgError);

    const res = await request(app)
      .post("/register")
      .send({ name: "Test User", email: "taken@test.com", password: "password123" });

    expect(res.statusCode).toBe(409);
    expect(res.body.error.code).toBe("DUPLICATE_ENTRY");
  });

  it("returns 500 with MISSING_CONFIG on a schema misconfiguration error", async () => {
    // Covers RegisterController.js line 88 — the UNDEFINED_COLUMN /
    // UNDEFINED_TABLE / NOT_NULL_VIOLATION branch, which indicates a schema
    // problem rather than a user error and returns MISSING_CONFIG so the
    // client is not told to "reset a password that was never created".
    mockBcrypt.hash.mockResolvedValueOnce("$2b$10$hashedpw");

    const pgError = new Error("column does not exist");
    pgError.code = "42703"; // PG UNDEFINED_COLUMN
    pgError.column = "email";
    mockTransaction.mockRejectedValueOnce(pgError);

    const res = await request(app).post("/register").send(validBody);

    expect(res.statusCode).toBe(500);
    expect(res.body.error.code).toBe("MISSING_CONFIG");
  });

  it("returns 500 with DB_ERROR on unexpected database error", async () => {
    mockBcrypt.hash.mockResolvedValueOnce("$2b$10$hashedpw");
    mockTransaction.mockRejectedValueOnce(new Error("Connection terminated unexpectedly"));

    const res = await request(app).post("/register").send(validBody);

    expect(res.statusCode).toBe(500);
    expect(res.body.error.code).toBe("DB_ERROR");
  });
});
