import { Errors } from "../errors/errorCodes.js";

const isValidPassword = async (password, hash, bcrypt) => {
  const result = await bcrypt.compare(password, hash);
  return result;
};

const signInHandler = (db, bcrypt) => async (req, res, next) => {
  const { email, password } = req.body;
  if (!email || !password)
    return next(Errors.missingFields(["email", "password"]));
  db.transaction(async (trx) => {
    try {
      const data = await trx
        .select("email", "hash")
        .from("login")
        .where({ email });
      if (data.length !== 0) {
        const isValid = await isValidPassword(password, data[0].hash, bcrypt);
        if (isValid) {
          const user = await trx("users").select("*").where({ email });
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
