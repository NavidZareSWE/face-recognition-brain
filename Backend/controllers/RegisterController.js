import { Errors } from "../errors/errorCodes.js";

const hashPassword = async (password, bcrypt) => {
  const saltRounds = 10;
  const hashedPass = await bcrypt.hash(password, saltRounds);
  return hashedPass;
};

const handleRegister = (db, bcrypt) => async (req, res, next) => {
  const { name, password } = req.body;
  // Reject non-string "email" values and normalize casing/whitespace before
  // it's ever used in a query or stored, so it always matches SignIn's
  // lookup regardless of how the user typed it.
  const email =
    typeof req.body.email === "string"
      ? req.body.email.trim().toLowerCase()
      : null;

  if (!name || !email || !password)
    return next(Errors.missingFields(["name", "email", "password"]));

  try {
    const hash = await hashPassword(password, bcrypt);
    db.transaction((trx) => {
      trx
        .insert({ hash, email })
        .into("login")
        .returning("email")
        .then((loginEmail) =>
          trx("users")
            .returning("*")
            .insert({
              name: name,
              email: loginEmail[0].email,
              entries: 0,
              joined: new Date(),
            })
            .then((user) => res.json(user[0]))
            .catch((err) => {
              console.error("[Register Insert Error]", err.message);
              return next(Errors.duplicateEntry("email"));
            })
        )
        .then(trx.commit)
        .catch(trx.rollback);
    });
  } catch (err) {
    console.error("[Register Error]", err.message);
    return next(Errors.dbError("register"));
  }
};
export { handleRegister };