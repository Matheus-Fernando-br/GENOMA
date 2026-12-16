/*
 * Cliente da API de frequência (backend no Render).
 * A sessão fica só na aba do navegador (sessionStorage): fechar a aba encerra o acesso.
 */

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "https://genoma-api.onrender.com").replace(/\/$/, "");

const KEY = "genoma:frequencia:sessao";

export type Tipo = "coordenacao" | "professor";

export interface Sessao {
  token: string;
  usuario: { id: string; nome: string; tipo: Tipo };
}

export function lerSessao(): Sessao | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Sessao) : null;
  } catch {
    return null;
  }
}

export function salvarSessao(s: Sessao): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* sem armazenamento: o usuário terá que entrar de novo ao recarregar */
  }
}

export function limparSessao(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** Área de cada tipo de usuário. */
export const areaDe = (tipo: Tipo) => (tipo === "coordenacao" ? "/frequencia/coordenacao" : "/frequencia/professor");

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface Opcoes {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  form?: FormData;
  /** Sem token (ex.: login). Padrão: usa o token da sessão. */
  anonimo?: boolean;
  /** Tempo máximo em ms. O Render gratuito pode levar ~1 min para "acordar". */
  timeout?: number;
}

export async function api<T>(caminho: string, op: Opcoes = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (!op.anonimo) {
    const s = lerSessao();
    if (s) headers.Authorization = `Bearer ${s.token}`;
  }
  let body: BodyInit | undefined;
  if (op.form) body = op.form;
  else if (op.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(op.body);
  }

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), op.timeout ?? 90_000);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${caminho}`, { method: op.method ?? "GET", headers, body, signal: ctl.signal });
  } catch {
    throw new ApiError(0, "Não consegui falar com o servidor. Confira a internet e tente de novo.");
  } finally {
    clearTimeout(timer);
  }

  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    /* resposta sem corpo */
  }
  if (!res.ok) {
    const msg = (json as { erro?: string } | null)?.erro ?? "Algo deu errado. Tente novamente.";
    if (res.status === 401 && !op.anonimo) limparSessao();
    throw new ApiError(res.status, msg);
  }
  return json as T;
}
