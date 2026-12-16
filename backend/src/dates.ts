/** Datas como texto "AAAA-MM-DD" (sem fuso): toda a conta é feita em UTC só para somar dias. */

export function hojeBR(now = new Date()): string {
  // en-CA formata como AAAA-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now);
}

export function isISODate(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

const toUTC = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const fmt = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(s: string, n: number): string {
  const d = toUTC(s);
  d.setUTCDate(d.getUTCDate() + n);
  return fmt(d);
}

/** 0 = domingo … 6 = sábado */
export function diaDaSemana(s: string): number {
  return toUTC(s).getUTCDay();
}

export const fimDeSemana = (s: string) => [0, 6].includes(diaDaSemana(s));

/** Segunda a sexta da semana que contém `s`. */
export function semanaUtil(s: string): string[] {
  const dow = diaDaSemana(s); // 0..6
  const segunda = addDays(s, dow === 0 ? -6 : 1 - dow);
  return [0, 1, 2, 3, 4].map((i) => addDays(segunda, i));
}

export function anoLetivo(s: string): number {
  return Number(s.slice(0, 4));
}
