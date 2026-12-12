import { isDemo } from "../config";
import init from "./migrations/0001_init";

// Two drivers behind one small interface: postgres.js for a real database and
// PGlite (Postgres compiled to WebAssembly) for tests and demo mode, so both
// run the same migrations and the same constraints.

export type Row = Record<string, unknown>;
export interface Db {
  query<T = Row>(text: string, params?: unknown[]): Promise<T[]>;
  exec(text: string): Promise<void>;
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

const MIGRATIONS: { id: string; sql: string }[] = [{ id: "0001_init", sql: init }];

export async function migrate(db: Db): Promise<string[]> {
  await db.exec(`
    create table if not exists public.secondclose_migrations (id text primary key, applied_at timestamptz not null default now());
    alter table public.secondclose_migrations enable row level security;`);
  const done = new Set((await db.query<{ id: string }>("select id from public.secondclose_migrations")).map((r) => r.id));
  const applied: string[] = [];
  for (const m of MIGRATIONS) {
    if (done.has(m.id)) continue;
    await db.tx(async (t) => {
      await t.exec(m.sql);
      await t.query("insert into public.secondclose_migrations (id) values ($1)", [m.id]);
    });
    applied.push(m.id);
  }
  return applied;
}

type PgLike = {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
  exec(text: string): Promise<unknown>;
};

export async function openPglite(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = await PGlite.create();
  const wrap = (c: PgLike, inTx: boolean): Db => ({
    query: async <T>(text: string, params: unknown[] = []) => (await c.query(text, params)).rows as T[],
    exec: async (text) => { await c.exec(text); },
    tx: (fn) => (inTx ? fn(wrap(c, true)) : (pg.transaction((t) => fn(wrap(t as PgLike, true))) as ReturnType<typeof fn>)),
    close: () => pg.close(),
  });
  return wrap(pg as PgLike, false);
}

export async function openPostgres(url: string): Promise<Db> {
  const { default: postgres } = await import("postgres");
  // prepare:false keeps this compatible with Supabase's transaction pooler.
  const sql = postgres(url, { max: 5, idle_timeout: 20, connect_timeout: 10, prepare: false, onnotice: () => {} });
  type Conn = { unsafe: (text: string, params?: never[]) => Promise<unknown> };
  const wrap = (c: Conn, inTx: boolean): Db => ({
    query: async <T>(text: string, params: unknown[] = []) => [...((await c.unsafe(text, params as never[])) as T[])],
    exec: async (text) => { await c.unsafe(text); },
    tx: (fn) => (inTx ? fn(wrap(c, true)) : (sql.begin((t) => fn(wrap(t as unknown as Conn, true))) as ReturnType<typeof fn>)),
    close: () => sql.end({ timeout: 5 }),
  });
  return wrap(sql as unknown as Conn, false);
}

// One connection per server process. Kept on globalThis so dev-server reloads
// and separately bundled routes share it.
const store = globalThis as unknown as { __secondcloseDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  return (store.__secondcloseDb ||= connect().catch((e) => {
    store.__secondcloseDb = undefined;
    throw e;
  }));
}

async function connect(): Promise<Db> {
  if (isDemo()) {
    const db = await openPglite();
    await migrate(db);
    const { seedDemo } = await import("../demo/seed");
    await seedDemo(db);
    return db;
  }
  const url = (process.env.SECONDCLOSE_DATABASE_URL || "").trim();
  if (!url) throw new Error("SECONDCLOSE_DATABASE_URL is not set");
  return openPostgres(url);
}
