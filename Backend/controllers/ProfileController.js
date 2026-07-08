import { Errors } from "../errors/errorCodes.js";

const profileHandler = (db) => (req, res, next) => {
  const { id } = req.params;

  db.select("*")
    .from("users")
    .where({ id })
    .then((user) => {
      if (user.length) res.json(user[0]);
      else return next(Errors.userNotFound());
    })
    .catch((err) => {
      console.error("[Profile Error]", err.message);
      return next(Errors.dbError("profile"));
    });
};
export { profileHandler };
