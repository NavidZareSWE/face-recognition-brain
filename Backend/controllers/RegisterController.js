import { Errors } from "../errors/errorCodes.js";

/**
 * PostgreSQL error classes we can act on.
 * https://www.postgresql.org/docs/current/errcodes-appendix.html
 */
const PG = {
  UNIQUE_VIOLATION: "23505",
  NOT_NULL_VIOLATION: "23502",
  UNDEFINED_COLUMN: "42703",
  UNDEFINED_TABLE: "42P01",
};

const hashPassword = async (password, bcrypt) => {
  const saltRounds = 10;
  return bcrypt.hash(password, saltRounds);
};


const handleRegister = (db, bcrypt) => async (req, res, next) => {
  const { name, password } = req.body;
  // Reject non-string "email" values and normalize casing/whitespace before
  // it's ever used in a query or stored, so it always matches SignIn's lookup
  // regardless of how the user typed it.
  const email =
    typeof req.body.email === "string"
      ? req.body.email.trim().toLowerCase()
      : null;

  if (
    typeof name !== "string" ||
    !name.trim() ||
    !email ||
    typeof password !== "string" ||
    !password
  ) {
    return next(Errors.missingFields(["name", "email", "password"]));
  }

  try {
    const hash = await hashPassword(password, bcrypt);

    const user = await db.transaction(async (trx) => {
      const [login] = await trx("login")
        .insert({ hash, email })
        .returning("email");

      const [created] = await trx("users")
        .insert({
          name: name.trim(),
          email: login.email,
          // Set explicitly rather than relying on a column default. If the
          // schema was created without DEFAULT 0, omitting this leaves entries
          // NULL, and NULL + 1 is NULL - the scan counter would never move.
          entries: 0,
          joined: new Date(),
        })
        .returning(["id", "name", "email", "entries", "joined"]);

      return created;
    });

    return res.json({ ...user, entries: Number(user.entries) || 0 });
  } catch (err) {
    // Log everything the driver gives us. `constraint` and `table` are what
    // distinguish "this email is taken" from "the schema is wrong".
    console.error("[Register Error]", {
      message: err.message,
      code: err.code,
      detail: err.detail,
      constraint: err.constraint,
      table: err.table,
      column: err.column,
      email,
    });

    if (err.code === PG.UNIQUE_VIOLATION) {
      return next(Errors.duplicateEntry(err.constraint || "email"));
    }

    if (
      err.code === PG.UNDEFINED_COLUMN ||
      err.code === PG.UNDEFINED_TABLE ||
      err.code === PG.NOT_NULL_VIOLATION
    ) {
      // A schema problem, not a user problem. Saying "email already exists"
      // here sends the user off to reset a password that was never created.
      return next(Errors.missingConfig([err.column || err.constraint || "schema"]));
    }

    return next(Errors.dbError("register"));
  }
};

export { handleRegister };