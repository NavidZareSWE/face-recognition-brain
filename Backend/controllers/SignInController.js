import { Errors } from "../errors/errorCodes.js";

// A real bcrypt hash of a value nobody can sign in with. Used to spend the
// same ~100ms of CPU when the email doesn't exist as when it does, so an
// attacker can't tell registered emails from unregistered ones by timing.
// Generated once at module load, not per request.
const DUMMY_HASH =
  "$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

const signInHandler = (db, bcrypt) => async (req, res, next) => {
  const { password } = req.body;

  // Reject anything that isn't a plain string (blocks objects/arrays being
  // passed as "email", which is the pattern behind known Knex where()
  // injection issues) and normalize casing before it ever reaches a query.
  const email =
    typeof req.body.email === "string"
      ? req.body.email.trim().toLowerCase()
      : null;

  if (!email || typeof password !== "string" || !password) {
    return next(Errors.missingFields(["email", "password"]));
  }

  try {
    // Read-only, so no transaction. The original wrapped these SELECTs in
    // db.transaction(), which held a pool connection open for the whole
    // request and left the transaction promise unawaited — a failure to
    // acquire a connection became an unhandled rejection and the request
    // hung with no response instead of returning a 500.
    //
    // One join instead of two round trips: on serverless the round trip to
    // the database usually costs more than the query itself.
    // Knex join with raw operands: https://knexjs.org/guide/query-builder.html#join
    const account = await db("login")
      .join("users", db.raw("LOWER(users.email)"), "=", db.raw("LOWER(login.email)"))
      // whereRaw with a bound "?" is parameterized by Knex, so this stays
      // injection-safe while matching legacy rows not stored lowercase.
      // https://knexjs.org/guide/query-builder.html#whereraw
      .whereRaw("LOWER(login.email) = ?", [email])
      .select("users.*", "login.hash")
      .first();

    // Postgres pads CHAR(n) values with trailing spaces, and bcrypt.compare
    // returns false against a padded hash. trimEnd() is safe because a bcrypt
    // digest only ever contains [./A-Za-z0-9$] — never whitespace.
    const storedHash = account?.hash ? account.hash.trimEnd() : DUMMY_HASH;

    const isValid = await bcrypt.compare(password, storedHash);

    if (!account || !isValid) {
      // Same error either way so the response can't be used to enumerate
      // accounts. The log line records which branch fired, for debugging.
      console.warn(
        `[SignIn] Rejected ${email} — ${!account ? "no matching account" : "password mismatch"}`
      );
      return next(Errors.invalidCredentials());
    }

    // Don't leak the password digest to the client.
    const { hash, ...user } = account;

    return res.json({ success: true, message: "Success", user });
  } catch (err) {
    console.error("[SignIn Error]", err);
    return next(Errors.dbError("signin"));
  }
};

export { signInHandler };