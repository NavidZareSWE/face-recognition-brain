import request from "supertest";
import createApp from "../app.js";

// Root route uses neither db nor bcrypt — safe to pass empty objects.
const app = createApp({}, {});

describe("GET /", () => {
  it("returns 200 with working message", async () => {
    const res = await request(app).get("/");

    expect(res.statusCode).toBe(200);
    expect(res.text).toBe("API is Working");
  });
});

describe("Error handler — unhandled (non-AppError) path", () => {
  it("returns 500 with INTERNAL_ERROR for unexpected thrown errors", async () => {
    // Create a separate app instance so the crash route doesn't pollute
    // the shared app used by the rest of this file.
    const testApp = createApp({}, {});

    // Express 5 automatically catches synchronous throws in route handlers
    // and forwards them to the next error handler, so no try/catch is needed
    // inside the route itself to exercise the error handler's non-AppError path.
    testApp.get("/crash", () => {
      throw new Error("boom");
    });

    const res = await request(testApp).get("/crash");

    expect(res.statusCode).toBe(500);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("INTERNAL_ERROR");
  });
});
