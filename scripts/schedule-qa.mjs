import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
const db = new PGlite();
try {
  await db.exec(`
    create schema cron;
    create table cron.job (jobname text primary key, cadence text, command text);
    create function cron.schedule(n text, c text, s text) returns bigint
    language sql as $$
      insert into cron.job values (n,c,s)
      on conflict(jobname) do update set cadence=excluded.cadence,command=excluded.command
      returning 1::bigint
    $$;
  `);
  const sql = await readFile("supabase/schedule-fast.staging.sql", "utf8");
  await assert.rejects(db.exec(sql), /Configure the existing/);
  await db.exec(
    "insert into cron.job values ('techscroll-refresh','17 0,2 * * *','old')",
  );
  await db.exec(sql);
  await db.exec(sql);
  const { rows } = await db.query("select * from cron.job");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].cadence, "*/2 * * * *");
  assert.match(rows[0].command, /net\.http_get/);
  assert.match(rows[0].command, /vault\.decrypted_secrets/);
  console.log(
    "PASS: staging schedule requires a configured job, then replaces it idempotently (stubbed pg_cron; no hosted invocation).",
  );
} finally {
  await db.close();
}
