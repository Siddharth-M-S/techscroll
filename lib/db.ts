import { Pool } from "pg";
import { readFile } from "node:fs/promises";
import { demoId, seed, type Query } from "./seed";
import type { PGlite } from "@electric-sql/pglite";
export const demo =
  process.env.NODE_ENV !== "production" &&
  !process.env.VERCEL &&
  !process.env.DATABASE_URL &&
  !process.env.NEXT_PUBLIC_SUPABASE_URL;
const state = globalThis as typeof globalThis & {
  tsPool?: Pool;
  tsDb?: Promise<PGlite>;
};
async function local() {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite();
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to authenticated;`);
  await db.exec(await readFile("supabase/migrations/001.sql", "utf8"));
  await db.query("insert into auth.users values($1)", [demoId]);
  await db.query("insert into users(id,username) values($1,'alex')", [demoId]);
  await seed(
    async (s, p) => (await db.query<Record<string, unknown>>(s, p)).rows,
  );
  return db;
}
export async function role(q: Query, user: string) {
  await q(
    "select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',json_build_object('sub',$1::text,'role','authenticated')::text,true)",
    [user],
  );
  await q("set local role authenticated");
}
export async function tx<T>(fn: (q: Query) => Promise<T>, user?: string) {
  async function run(q: Query) {
    if (user) await role(q, user);
    return fn(q);
  }
  if (demo) {
    const db = await (state.tsDb ??= local());
    return db.transaction((t) =>
      run(async (s, p) => (await t.query<Record<string, unknown>>(s, p)).rows),
    );
  }
  if (!process.env.DATABASE_URL) throw Error();
  const pool = (state.tsPool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 2,
    connectionTimeoutMillis: 8000,
  }));
  const c = await pool.connect();
  try {
    await c.query("begin");
    const result = await run(async (s, p) => (await c.query(s, p)).rows);
    await c.query("commit");
    return result;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}
export async function permit(
  k: string,
  max: number,
  period: "day" | "hour" = "day",
) {
  return tx(
    async (q) =>
      (
        await q(
          `insert into private.limits as l values($1,1,date_trunc($2,now())+('1 '||$2)::interval)
on conflict(k) do update set n=case when l.until_at<=now() then 1 else l.n+1 end,until_at=excluded.until_at
where l.until_at<=now() or l.n<$3 returning n`,
          [k, period, max],
        )
      ).length > 0,
  );
}
