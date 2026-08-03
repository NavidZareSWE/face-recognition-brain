import request from "supertest";
import createApp from "../app.js";

// ─────────────────────────────────────────────
//  Mock db chain for imageHandler:
//
//  db("users")
//    .where({ id })
//    .update({ entries: db.raw(...) })
//    .returning(["id", "entries"])   ← the only call that returns a Promise
// ─────────────────────────────────────────────
const mockReturning = jest.fn();

const mockChain = {
  where: jest.fn().mockReturnThis(),
  update: jest.fn().mockReturnThis(),
  returning: mockReturning,
};

const mockDb = jest.fn().mockReturnValue(mockChain);
// db.raw() is called to build the COALESCE expression — its return value
// is only used as a property value inside the .update() object, so any
// non-throwing return is acceptable here.
mockDb.raw = jest.fn().mockReturnValue("__raw__");

const app = createApp(mockDb, {});

beforeEach(() => {
  jest.clearAllMocks();
});

describe("POST /image", () => {
  it("returns 200 with updated entries count on success", async () => {
    mockReturning.mockResolvedValueOnce([{ id: 1, entries: 6 }]);

    const res = await request(app).post("/image").send({ id: 1 });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.id).toBe(1);
    expect(res.body.entries).toBe(6);
  });

  it("returns 200 and coerces entries to a number", async () => {
    // Knex may return numeric strings from some PG driver versions
    mockReturning.mockResolvedValueOnce([{ id: 1, entries: "10" }]);

    const res = await request(app).post("/image").send({ id: 1 });

    expect(res.statusCode).toBe(200);
    expect(typeof res.body.entries).toBe("number");
    expect(res.body.entries).toBe(10);
  });

  it("returns 400 when id is missing", async () => {
    const res = await request(app).post("/image").send({});

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe("MISSING_FIELDS");
  });

  it("returns 400 when id is zero", async () => {
    const res = await request(app).post("/image").send({ id: 0 });

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe("MISSING_FIELDS");
  });

  it("returns 400 when id is negative", async () => {
    const res = await request(app).post("/image").send({ id: -1 });

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe("MISSING_FIELDS");
  });

  it("returns 400 when id is a non-numeric string", async () => {
    const res = await request(app).post("/image").send({ id: "abc" });

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe("MISSING_FIELDS");
  });

  it("returns 404 when user does not exist", async () => {
    // Knex UPDATE … RETURNING returns an empty array when WHERE matches nothing
    mockReturning.mockResolvedValueOnce([]);

    const res = await request(app).post("/image").send({ id: 999 });

    expect(res.statusCode).toBe(404);
    expect(res.body.error.code).toBe("USER_NOT_FOUND");
  });

  it("returns 500 on database error", async () => {
    mockReturning.mockRejectedValueOnce(new Error("Connection terminated unexpectedly"));

    const res = await request(app).post("/image").send({ id: 1 });

    expect(res.statusCode).toBe(500);
    expect(res.body.error.code).toBe("DB_ERROR");
  });
});
