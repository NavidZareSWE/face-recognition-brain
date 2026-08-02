import { Errors } from "../errors/errorCodes.js";

/**
 * Records one scan for a user and returns the new total.
 *
 * The count is incremented with COALESCE rather than knex's `.increment()`.
 * `.increment("entries", 1)` compiles to `set "entries" = "entries" + 1`, and
 * in SQL `NULL + 1` is NULL - so on any database where the `entries` column
 * has no NOT NULL DEFAULT 0, the UPDATE succeeds, RETURNING hands back a row,
 * the endpoint answers 200, and the value stays NULL forever. The client then
 * renders `Number(null) || 0` and the counter sits at zero no matter how many
 * scans run. `COALESCE(entries, 0) + 1` produces the same result on a
 * well-formed schema and repairs a NULL on the first write.
 *
 * knex .update() with a raw value: https://knexjs.org/guide/query-builder.html#update
 * knex .returning() (PostgreSQL): https://knexjs.org/guide/query-builder.html#returning
 */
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
      .update({ entries: db.raw("COALESCE(??, 0) + 1", ["entries"]) })
      .returning(["id", "entries"]);

    if (rows.length === 0) {
      console.warn(`[Image Entry] No user with id ${id}`);
      return next(Errors.userNotFound());
    }


    const entries = Number(rows[0].entries);

    return res.json({ success: true, id: rows[0].id, entries });
  } catch (err) {

    console.error("[Image Entry Error]", {
      message: err.message,
      code: err.code,
      detail: err.detail,
      constraint: err.constraint,
      userId: id,
    });
    return next(Errors.dbError("increment_entries"));
  }
};

export { imageHandler };
