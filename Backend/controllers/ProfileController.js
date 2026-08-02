import { Errors } from "../errors/errorCodes.js";

/**
 * Returns a user profile. The client re-reads this to keep the scan counter
 * honest, so it must never be answered from a cache and `entries` must always
 * come back as a number - a NULL column would otherwise render as a blank
 * count on the client.
 */
const profileHandler = (db) => async (req, res, next) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return next(Errors.invalidInput("Profile id must be a positive integer."));
  }

  try {
    const user = await db("users").where({ id }).select("*").first();

    if (!user) return next(Errors.userNotFound());

    res.set("Cache-Control", "no-store");
    return res.json({ ...user, entries: Number(user.entries) || 0 });
  } catch (err) {
    console.error("[Profile Error]", { message: err.message, code: err.code });
    return next(Errors.dbError("profile"));
  }
};

export { profileHandler };