import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { Config } from "./config.ts";

export type Tipo = "coordenacao" | "professor";

export interface Sessao {
  id: string;
  tipo: Tipo;
  nome: string;
}

/* --------------------------------------------------------------------------- data de nascimento */

/**
 * A senha do professor é a data de nascimento. Aceita "05/03/1985", "05031985", "5-3-1985"…
 * e devolve "05031985" (DDMMAAAA), ou null se não for uma data válida.
 */
export function normalizarNascimento(entrada: string): string | null {
  const s = entrada.trim();
  let d: number, m: number, y: number;

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s); // vindo de <input type="date">
  const br = /^(\d{1,2})\D+(\d{1,2})\D+(\d{4})$/.exec(s);
  if (iso) [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
  else if (br) [d, m, y] = [Number(br[1]), Number(br[2]), Number(br[3])];
  else if (/^\d{8}$/.test(s)) [d, m, y] = [Number(s.slice(0, 2)), Number(s.slice(2, 4)), Number(s.slice(4))];
  else return null;

  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  if (y < 1930 || y > new Date().getUTCFullYear() - 14) return null;
  return `${String(d).padStart(2, "0")}${String(m).padStart(2, "0")}${y}`;
}

/* ---------------------------------------------------------------------------------- senhas */

const COST = 10;
export const hashSenha = (senha: string) => bcrypt.hash(senha, COST);
export const confereSenha = (senha: string, hash: string) => bcrypt.compare(senha, hash);

/** Hash de mentira para gastar o mesmo tempo quando o usuário não existe (não revela quem existe). */
export const HASH_FALSO = bcrypt.hashSync("senha-inexistente", COST);

/* ------------------------------------------------------------------------------------ token */

const VALIDADE = "12h";

export function criarToken(s: Sessao, cfg: Config): string {
  return jwt.sign({ tipo: s.tipo, nome: s.nome }, cfg.jwtSecret, { subject: s.id, expiresIn: VALIDADE });
}

export function lerToken(token: string, cfg: Config): Sessao | null {
  try {
    const p = jwt.verify(token, cfg.jwtSecret) as jwt.JwtPayload;
    if (!p.sub || (p.tipo !== "coordenacao" && p.tipo !== "professor")) return null;
    return { id: p.sub, tipo: p.tipo, nome: String(p.nome ?? "") };
  } catch {
    return null;
  }
}

/* --------------------------------------------------------------------- limite de tentativas */

/**
 * Trava um usuário (e um IP) depois de muitas senhas erradas. Como a data de nascimento tem poucas
 * combinações, sem isso daria para descobrir uma senha por tentativa e erro.
 */
export class LimiteLogin {
  private falhas = new Map<string, { n: number; desde: number; ate: number }>();
  private max: number;
  private janelaMs: number;
  private bloqueioMs: number;

  constructor(max = 8, janelaMs = 15 * 60_000, bloqueioMs = 15 * 60_000) {
    this.max = max;
    this.janelaMs = janelaMs;
    this.bloqueioMs = bloqueioMs;
  }

  /** Segundos restantes de bloqueio (0 = liberado). */
  bloqueado(chave: string, agora = Date.now()): number {
    const f = this.falhas.get(chave);
    return f && f.ate > agora ? Math.ceil((f.ate - agora) / 1000) : 0;
  }

  falhou(chave: string, agora = Date.now()): void {
    let f = this.falhas.get(chave);
    if (!f || agora - f.desde > this.janelaMs) f = { n: 0, desde: agora, ate: 0 };
    f.n += 1;
    if (f.n >= this.max) f.ate = agora + this.bloqueioMs;
    this.falhas.set(chave, f);
    if (this.falhas.size > 5000) this.limpar(agora);
  }

  ok(chave: string): void {
    this.falhas.delete(chave);
  }

  private limpar(agora: number) {
    for (const [k, f] of this.falhas) if (f.ate < agora && agora - f.desde > this.janelaMs) this.falhas.delete(k);
  }
}
