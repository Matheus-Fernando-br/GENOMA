import pg from "pg";

/** Datas (DATE) ficam como texto "AAAA-MM-DD": evita o deslocamento de fuso que o tipo Date causaria. */
pg.types.setTypeParser(1082, (v) => v);

export interface Queryable {
  query<T = Record<string, any>>(sql: string, params?: unknown[]): Promise<T[]>;
}

export interface Db extends Queryable {
  /** Executa várias consultas em uma transação (desfaz tudo se algo falhar). */
  tx<T>(fn: (q: Queryable) => Promise<T>): Promise<T>;
  /** Executa um script com vários comandos (migrações). */
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
}

/** Remove o sslmode da URL (ele sobrescreveria a opção abaixo) e decide se precisa de SSL. */
/** Aceita senha com caracteres especiais (#, @, /, ?) sem codificar: separa no último "@" e codifica a senha. */
export function normalizarUrl(url: string): string {
  const m = /^(postgres(?:ql)?:\/\/)([^:/?#@]+):(.*)@([^@]+)$/.exec(url.trim());
  if (!m) return url.trim();
  const [, esquema, usuario, senha, resto] = m;
  let bruta = senha;
  try {
    bruta = decodeURIComponent(senha);
  } catch {
    /* senha já está "crua" (tem % solto) */
  }
  return `${esquema}${usuario}:${encodeURIComponent(bruta)}@${resto}`;
}

function prepare(entrada: string): { connectionString: string; ssl: pg.PoolConfig["ssl"] } {
  let u: URL;
  try {
    u = new URL(normalizarUrl(entrada));
  } catch {
    // não imprime a URL: ela contém a senha
    throw new Error("DATABASE_URL inválida. Formato: postgresql://usuario:senha@host:5432/postgres");
  }
  const local = ["localhost", "127.0.0.1", "::1"].includes(u.hostname);
  u.searchParams.delete("sslmode");
  // O pooler do Supabase usa uma autoridade certificadora própria; a conexão segue criptografada.
  return { connectionString: u.toString(), ssl: local ? undefined : { rejectUnauthorized: false } };
}

export function createPgDb(url: string): Db {
  const pool = new pg.Pool({ ...prepare(url), max: 8, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 15_000 });
  pool.on("error", (err) => console.error("[db] erro em conexão ociosa:", err.message));

  return {
    async query(sql, params) {
      const r = await pool.query(sql, params as unknown[]);
      return r.rows;
    },
    async tx(fn) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const out = await fn({ query: async (sql, params) => (await client.query(sql, params as unknown[])).rows });
        await client.query("commit");
        return out;
      } catch (err) {
        await client.query("rollback").catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
    async exec(sql) {
      await pool.query(sql);
    },
    close: () => pool.end(),
  };
}

/** Banco em memória (PGlite = Postgres real em WebAssembly): para desenvolvimento e testes. */
export async function createMemoryDb(): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite({ parsers: { 1082: (v: string) => v } });
  await db.waitReady;
  return {
    async query(sql, params) {
      return (await db.query(sql, params as unknown[])).rows as any[];
    },
    async tx(fn) {
      return db.transaction((tx) => fn({ query: async (sql, params) => (await tx.query(sql, params as unknown[])).rows as any[] }));
    },
    async exec(sql) {
      await db.exec(sql);
    },
    close: () => db.close(),
  };
}
