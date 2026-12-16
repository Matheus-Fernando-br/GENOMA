import { hashSenha } from "./auth.ts";
import type { Config } from "./config.ts";
import type { Db } from "./db.ts";
import { normUsuario } from "./text.ts";

/** Cria a conta da coordenação na primeira vez. Nunca sobrescreve: depois disso a senha é trocada pelo sistema. */
export async function garantirCoordenacao(db: Db, cfg: Config, log: (m: string) => void = console.log): Promise<void> {
  const usuario = normUsuario(cfg.coordUser);
  const [existe] = await db.query("select 1 as ok from usuarios where usuario = $1", [usuario]);
  if (existe) return;

  // Em desenvolvimento usa a senha combinada; em produção ela precisa vir do ambiente (não fica no código).
  const senha = cfg.coordPassword ?? (cfg.isProd ? undefined : "GSE");
  if (!senha) {
    log("[seed] COORD_PASSWORD não definida: a conta da coordenação NÃO foi criada.");
    return;
  }
  await db.query("insert into usuarios (tipo, nome, usuario, senha_hash) values ('coordenacao', 'Coordenação', $1, $2)", [usuario, await hashSenha(senha)]);
  log(`[seed] conta da coordenação criada (usuário: ${usuario}).`);
}
