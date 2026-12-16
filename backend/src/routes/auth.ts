import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { HASH_FALSO, confereSenha, criarToken, hashSenha, normalizarNascimento } from "../auth.ts";
import { exigir, type Contexto } from "../app.ts";
import { bad, HttpError } from "../errors.ts";
import { normUsuario } from "../text.ts";

const Login = z.object({ usuario: z.string().min(1, "Informe o usuário.").max(80), senha: z.string().min(1, "Informe a senha.").max(100) });
const TrocaSenha = z.object({ atual: z.string().min(1).max(100), nova: z.string().min(8, "A nova senha precisa ter pelo menos 8 caracteres.").max(100) });

export function rotasAuth(app: FastifyInstance, ctx: Contexto) {
  app.post("/auth/login", async (req, reply) => {
    const { usuario, senha } = Login.parse(req.body);
    const chaveU = `u:${normUsuario(usuario)}`;
    const chaveIp = `ip:${req.ip}`;

    const espera = Math.max(ctx.limiteUsuario.bloqueado(chaveU), ctx.limiteIp.bloqueado(chaveIp));
    if (espera > 0) {
      reply.header("Retry-After", String(espera));
      throw new HttpError(429, `Muitas tentativas. Aguarde ${Math.ceil(espera / 60)} min e tente de novo.`);
    }

    const [u] = await ctx.db.query<{ id: string; tipo: "coordenacao" | "professor"; nome: string; senha_hash: string; ativo: boolean }>(
      "select id, tipo, nome, senha_hash, ativo from usuarios where usuario = $1",
      [normUsuario(usuario)],
    );

    // Professor: a senha é a data de nascimento (qualquer formato). Coordenação: senha exata.
    let digitada = senha;
    if (u?.tipo === "professor") digitada = normalizarNascimento(senha) ?? "";

    // Sempre gasta o tempo de uma comparação, exista o usuário ou não.
    const ok = u && u.ativo && digitada !== "" ? await confereSenha(digitada, u.senha_hash) : (await confereSenha(senha, HASH_FALSO), false);

    if (!ok || !u) {
      ctx.limiteUsuario.falhou(chaveU);
      ctx.limiteIp.falhou(chaveIp);
      throw new HttpError(401, "Usuário ou senha inválidos.");
    }
    ctx.limiteUsuario.ok(chaveU);
    await ctx.db.query("update usuarios set ultimo_login = now() where id = $1", [u.id]);
    return { token: criarToken({ id: u.id, tipo: u.tipo, nome: u.nome }, ctx.cfg), usuario: { id: u.id, nome: u.nome, tipo: u.tipo } };
  });

  app.get("/me", { preHandler: exigir(ctx) }, async (req) => req.sessao);

  // Só a coordenação tem senha "de verdade" (a dos professores é a data de nascimento, definida por ela).
  app.post("/me/senha", { preHandler: exigir(ctx, "coordenacao") }, async (req) => {
    const { atual, nova } = TrocaSenha.parse(req.body);
    const [u] = await ctx.db.query<{ senha_hash: string }>("select senha_hash from usuarios where id = $1", [req.sessao!.id]);
    if (!(await confereSenha(atual, u.senha_hash))) throw bad("A senha atual não confere.");
    await ctx.db.query("update usuarios set senha_hash = $2 where id = $1", [req.sessao!.id, await hashSenha(nova)]);
    return { ok: true };
  });
}
