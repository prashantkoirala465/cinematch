import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { closePool, pool } from "./db.js";

const migrationsDir = fileURLToPath(new URL("../migrations", import.meta.url));

async function migrate() {
  const client = await pool.connect();

  try {
    await client.query(`
      create table if not exists _migrations (
        name text primary key,
        applied_at timestamptz not null default now()
      )
    `);

    const applied = new Set(
      (await client.query<{ name: string }>("select name from _migrations")).rows.map(
        (row) => row.name,
      ),
    );

    const files = (await readdir(migrationsDir)).filter((file) => file.endsWith(".sql")).sort();

    for (const file of files) {
      if (applied.has(file)) {
        console.log(`skip ${file}`);
        continue;
      }

      const sql = await readFile(new URL(`../migrations/${file}`, import.meta.url), "utf8");

      await client.query("begin");
      try {
        await client.query(sql);
        await client.query("insert into _migrations (name) values ($1)", [file]);
        await client.query("commit");
        console.log(`applied ${file}`);
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
    }
  } finally {
    client.release();
    await closePool();
  }
}

migrate().catch((error) => {
  console.error(error);
  process.exit(1);
});
