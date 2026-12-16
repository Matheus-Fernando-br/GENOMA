import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { ZodError } from "zod";
import { LimiteLogin, lerToken, type Sessao, type Tipo } from "./auth.ts";
import type { Config } from "./config.ts";
import type { Db } from "./db.ts";
import { HttpError } from "./errors.ts";
import { rotasAuth } from "./routes/auth.ts";
import { rotasChamadas } from "./routes/chamadas.ts";
import { rotasCoord } from "./routes/coord.ts";

export interface Contexto {
  db: Db;
  cfg: Config;
  limiteUsuario: LimiteLogin;
  limiteIp: LimiteLogin;
}

declare module "fastify" {
  interface FastifyRequest {
    sessao?: Sessao;
  }
}

export async function buildApp(db: Db, cfg: Config): Promise<FastifyInstance> {
  const app = Fastify({ logger: cfg.isProd ? { level: "info" } : false, trustProxy: true, bodyLimit: 1_000_000 });
  const ctx: Contexto = {
    db,
    cfg,
    limiteUsuario: new LimiteLogin(8),
    limiteIp: new LimiteLogin(80), // a escola inteira costuma sair pelo mesmo IP: limite bem mais folgado
  };

  await app.register(cors, {
    origin: cfg.corsOrigins.length ? cfg.corsOrigins : true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type"],
    maxAge: 86400,
  });
  await app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024, files: 1 } });

  app.setErrorHandler((err: any, req, reply) => {
    if (err instanceof HttpError) return reply.status(err.status).send({ erro: err.message });
    if (err instanceof ZodError) {
      const i = err.issues[0];
      const campo = i?.path?.length ? ` (${i.path.join(".")})` : "";
      return reply.status(400).send({ erro: `${i?.message ?? "Dados inválidos."}${campo}` });
    }
    if (err?.code === "FST_REQ_FILE_TOO_LARGE") return reply.status(413).send({ erro: "Arquivo muito grande (máximo 10 MB)." });
    if (err?.statusCode && err.statusCode < 500) return reply.status(err.statusCode).send({ erro: err.message });
    req.log.error(err);
    return reply.status(500).send({ erro: "Erro interno. Tente novamente em instantes." });
  });

  app.get("/health", async () => ({ ok: true }));
  app.get("/health/db", async () => {
    await db.query("select 1");
    const [m] = await db.query<{ n: number }>("select count(*)::int as n from _migrations");
    return { ok: true, migracoes: m.n };
  });

  rotasAuth(app, ctx);
  rotasChamadas(app, ctx);
  rotasCoord(app, ctx);
  return app;
}

/** Exige login (e, opcionalmente, um tipo de usuário). O usuário é conferido no banco a cada pedido,
 *  então desativar um professor vale imediatamente, mesmo com o token ainda não vencido. */
export function exigir(ctx: Contexto, ...tipos: Tipo[]) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    const auth = req.headers.authorization ?? "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
    const s = token ? lerToken(token, ctx.cfg) : null;
    if (!s) return reply.status(401).send({ erro: "Sessão expirada. Entre novamente." });

    const [u] = await ctx.db.query<{ id: string; tipo: Tipo; nome: string; ativo: boolean }>(
      "select id, tipo, nome, ativo from usuarios where id = $1",
      [s.id],
    );
    if (!u || !u.ativo) return reply.status(401).send({ erro: "Acesso desativado. Fale com a coordenação." });
    if (tipos.length && !tipos.includes(u.tipo)) return reply.status(403).send({ erro: "Sem permissão para esta ação." });
    req.sessao = { id: u.id, tipo: u.tipo, nome: u.nome };
  };
}
