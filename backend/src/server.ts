import { buildApp } from "./app.ts";
import { loadConfig } from "./config.ts";
import { createMemoryDb, createPgDb, type Db } from "./db.ts";
import { migrate } from "./migrate.ts";
import { garantirCoordenacao } from "./seed.ts";

const cfg = loadConfig();

let db: Db;
if (cfg.databaseUrl) {
  db = createPgDb(cfg.databaseUrl);
} else if (!cfg.isProd) {
  console.log("[db] DATABASE_URL não definida: usando banco em memória (os dados somem ao reiniciar).");
  db = await createMemoryDb();
} else {
  throw new Error("DATABASE_URL é obrigatória em produção.");
}

await migrate(db);
await garantirCoordenacao(db, cfg);

const app = await buildApp(db, cfg);
await app.listen({ port: cfg.port, host: "0.0.0.0" });
console.log(`[api] no ar na porta ${cfg.port}`);

for (const sinal of ["SIGTERM", "SIGINT"] as const) {
  process.on(sinal, async () => {
    await app.close();
    await db.close();
    process.exit(0);
  });
}
