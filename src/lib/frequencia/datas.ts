/** Datas como "AAAA-MM-DD" (sem fuso). */

export function hojeBR(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now);
}

const toUTC = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

export function addDias(s: string, n: number): string {
  const d = toUTC(s);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** "2026-12-14" → "14/12/2026" */
export const fmtData = (s: string) => (s ? s.split("-").reverse().join("/") : "");
/** "2026-12-14" → "14/12" */
export const fmtDiaMes = (s: string) => s.slice(8, 10) + "/" + s.slice(5, 7);

const SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const SEMANA_CURTA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const diaSemana = (s: string) => SEMANA[toUTC(s).getUTCDay()];
export const diaSemanaCurto = (s: string) => SEMANA_CURTA[toUTC(s).getUTCDay()];
export const ehFimDeSemana = (s: string) => [0, 6].includes(toUTC(s).getUTCDay());

/** Segunda-feira da semana que contém `s`. */
export function segundaDe(s: string): string {
  const dow = toUTC(s).getUTCDay();
  return addDias(s, dow === 0 ? -6 : 1 - dow);
}

/** "14:32" no horário de Brasília a partir de um timestamp do banco. */
export function fmtHora(ts: string | null): string {
  if (!ts) return "";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(ts));
}

export function fmtDataHora(ts: string | Date): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }).format(new Date(ts));
}

/** "2026-12" → primeiro e último dia do mês. */
export function limitesDoMes(ym: string): { de: string; ate: string } {
  const [y, m] = ym.split("-").map(Number);
  const de = `${y}-${String(m).padStart(2, "0")}-01`;
  const ate = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return { de, ate };
}

/** Segunda a sexta da semana de `s`. */
export function limitesDaSemana(s: string): { de: string; ate: string } {
  const seg = segundaDe(s);
  return { de: seg, ate: addDias(seg, 4) };
}
