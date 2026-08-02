import { Errors } from "../errors/errorCodes.js";

const imageHandler = (db) => async (req, res, next) => {
  const raw = req.body.id;
  const id =
    typeof raw === "number" || typeof raw === "string" ? Number(raw) : NaN;

  if (!Number.isInteger(id) || id <= 0) {
    return next(Errors.missingFields(["id"]));
  }

  try {
    const rows = await db("users")
      .where({ id })
      .increment("entries", 1)
      .returning(["id", "entries"]);

    if (rows.length === 0) {
      console.warn(`[Image Entry] No user with id ${id}`);
      return next(Errors.userNotFound());
    }

    return res.json({ success: true, entries: rows[0] });
  } catch (err) {
    console.error("[Image Entry Error]", err);
    return next(Errors.dbError("increment_entries"));
  }
};

export { imageHandler };
