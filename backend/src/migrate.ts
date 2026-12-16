import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Db } from "./db.ts";

const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), "..", "migrations");

/** Aplica, em ordem, os arquivos migrations/*.sql que ainda não foram aplicados. Seguro rodar a cada início. */
export async function migrate(db: Db, log: (msg: string) => void = console.log): Promise<string[]> {
  await db.exec(`create table if not exists _migrations (name text primary key, aplicada_em timestamptz not null default now())`);
  const done = new Set((await db.query<{ name: string }>("select name from _migrations")).map((r) => r.name));
  const applied: string[] = [];

  const files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = readFileSync(join(MIGRATIONS_DIR, file), "utf8");
    await db.tx(async (q) => {
      // dentro da transação: script e registro juntos
      for (const stmt of splitStatements(sql)) await q.query(stmt);
      await q.query("insert into _migrations (name) values ($1)", [file]);
    });
    log(`[migrate] aplicada: ${file}`);
    applied.push(file);
  }
  return applied;
}

/** Divide o script em comandos (os nossos não têm ';' dentro de textos ou funções). */
function splitStatements(sql: string): string[] {
  return sql
    .split("\n")
    .filter((l) => !l.trim().startsWith("--"))
    .join("\n")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);
}
