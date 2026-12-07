import { readFile } from "node:fs/promises";
import pg from "pg";
const { password } = JSON.parse(
  await readFile(".local/native-secrets.json", "utf8"),
);
const client = new pg.Client({
  host: "127.0.0.1",
  port: 54322,
  user: "postgres",
  database: "postgres",
  password,
});
await client.connect();
try {
  await client.query(await readFile("tests/local-fixtures.sql", "utf8"));
  console.log("Local fixture board ready.");
} finally {
  await client.end();
}
