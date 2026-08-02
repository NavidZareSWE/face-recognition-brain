import { Errors } from "../errors/errorCodes.js";

const isValidPassword = async (password, hash, bcrypt) => {
  const result = await bcrypt.compare(password, hash);
  return result;
};

const signInHandler = (db, bcrypt) => async (req, res, next) => {
  const { password } = req.body;
  // Reject anything that isn't a plain string (blocks objects/arrays being
  // passed as "email", which is the pattern behind known Knex where()
  // injection issues) and normalize casing before it ever reaches a query.
  const email =
    typeof req.body.email === "string"
      ? req.body.email.trim().toLowerCase()
      : null;

  if (!email || !password)
    return next(Errors.missingFields(["email", "password"]));
  db.transaction(async (trx) => {
    try {
      const data = await trx
        .select("email", "hash")
        .from("login")
        // whereRaw with a bound "?" param is parameterized by Knex, so this
        // stays injection-safe while also matching legacy rows whose email
        // wasn't stored lowercase.
        .whereRaw("LOWER(email) = ?", [email]);
      if (data.length !== 0) {
        const isValid = await isValidPassword(password, data[0].hash, bcrypt);
        if (isValid) {
          const user = await trx("users")
            .select("*")
            .whereRaw("LOWER(email) = ?", [email]);
          res.json({ success: true, message: "Success", user: user[0] });
        } else {
          return next(Errors.invalidCredentials());
        }
      } else {
        return next(Errors.invalidCredentials());
      }
    } catch (err) {
      console.error("[SignIn Error]", err.message);
      return next(Errors.dbError("signin"));
    }
  });
};
export { signInHandler };