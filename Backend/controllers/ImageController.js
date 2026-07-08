import { Errors } from "../errors/errorCodes.js";

const imageHandler = (db) => (req, res, next) => {
  const { id } = req.body;

  if (!id) {
    return next(Errors.missingFields(["id"]));
  }

  let prevEntries = -1;
  db.select("entries")
    .from("users")
    .where("id", "=", id)
    .then((arr) => (prevEntries = arr[0].entries));
  db("users")
    .where("id", "=", id)
    .increment("entries", 1)
    .returning("entries")
    .then((entries) => {
      if (entries !== prevEntries)
        res.json({ success: true, entries: entries[0] });
      else return next(Errors.dbError("increment_entries"));
    })
    .catch((err) => {
      console.error("[Image Entry Error]", err.message);
      return next(Errors.dbError("increment_entries"));
    });
};
export { imageHandler };
