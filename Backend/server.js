import "dotenv/config";
import bcrypt from "bcrypt";
import createApp from "./app.js";
import knexConfig from "./config/knex.js";

const port = process.env.PORT || 3_000;
const app = createApp(knexConfig, bcrypt);

app.listen(port, () => {
  console.log(`App is running on port: ${port}`);
});
