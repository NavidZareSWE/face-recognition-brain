import knex from "knex";

const connectionConfig = process.env.POSTGRES_URL
  ? { connectionString: process.env.POSTGRES_URL }
  : {
      host: process.env.PGHOST || "127.0.0.1",
      port: process.env.DB_PORT || 5432,
      user: process.env.PGUSER || "postgres",
      password: process.env.PGPASSWORD || "test",
      database: process.env.PGDATABASE || "smart-brain",
    };

const knexConfig = knex({
  client: "pg",
  connection: Object.assign({}, connectionConfig),
  pool: {
    // Official Knex API: fires when the pool acquires a new physical
    // connection from the DB. Docs: https://knexjs.org/guide/#aftercreate
    afterCreate: (conn, done) => {
      console.log("✅ PostgreSQL pool: new connection created.");
      done(null, conn);
    },
  },
});

// Knex's pool only creates connections when they're needed (on the
// first query, or up to `pool.min` — the exact timing isn't something
// I could confirm precisely from the docs). To get an explicit
// success/failure log right at startup, run a lightweight test query
// using knex's core `.raw()` + Promise interface
// (https://knexjs.org/guide/raw.html, https://knexjs.org/guide/interfaces.html#promises).
knexConfig
  .raw("SELECT 1")
  .then(() => {
    console.log("✅ PostgreSQL: connected successfully.");
  })
  .catch((err) => {
    console.error("❌ PostgreSQL: failed to connect.", err.message);
  });

export default knexConfig;