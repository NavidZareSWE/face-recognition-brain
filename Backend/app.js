import express from "express";
import cors from "cors";
import AIRouter from "./routes/AIRoute.js";
import { handleRegister } from "./controllers/RegisterController.js";
import { signInHandler } from "./controllers/SignInController.js";
import { profileHandler } from "./controllers/ProfileController.js";
import { imageHandler } from "./controllers/ImageController.js";
import errorHandler from "./middleware/errorHandler.js";

/**
 * Factory function that creates and returns the configured Express app.
 *
 * Accepts db and bcrypt as parameters so that tests can inject mocks without
 * touching the real PostgreSQL pool or bcrypt binary. The production entry
 * point (server.js) passes the real knex instance and bcrypt module.
 *
 * @param {import("knex").Knex} db   - Knex instance (or compatible mock)
 * @param {object}              bcrypt - bcrypt module (or compatible mock)
 * @returns {import("express").Express}
 */
const createApp = (db, bcrypt) => {
  const app = express();

  app.use(express.json());
  app.use(cors());

  app.get("/", (req, res) => {
    res.send("API is Working");
  });

  app.post("/signin", signInHandler(db, bcrypt));
  app.post("/register", handleRegister(db, bcrypt));
  app.get("/profile/:id", profileHandler(db));
  app.post("/image", imageHandler(db));
  app.use("/api/ai", AIRouter);

  // Centralized error handler — must be registered after all routes
  app.use(errorHandler);

  return app;
};

export default createApp;
