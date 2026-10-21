import type { ReportData } from "@/reports/types";

export function str(data: ReportData, id: string): string {
  const v = data[id];
  return typeof v === "string" ? v : "";
}

export function list(data: ReportData, id: string): string[] {
  const v = data[id];
  return Array.isArray(v) ? v : typeof v === "string" && v ? [v] : [];
}

export function has(data: ReportData, id: string, option: string): boolean {
  return list(data, id).includes(option);
}

/** "2026-10-21" -> "21/10/2026" */
export function formatDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

/** Partes de uma data para preencher campos "___/___/___". */
export function dateParts(iso: string): [string, string, string] {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? [m[3], m[2], m[1]] : ["", "", ""];
}

export function parseCurrency(value: string): number | null {
  const clean = value.replace(/[^\d,.-]/g, "");
  if (!clean) return null;
  // Formato brasileiro: 1.234,56
  const normalized = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function formatCurrency(value: string): string {
  const n = parseCurrency(value);
  return n === null ? value : brl.format(n);
}

/** Valor monetário sem o prefixo "R$" (para campos onde o modelo já imprime "R$"). */
export function formatCurrencyPlain(value: string): string {
  const n = parseCurrency(value);
  return n === null ? value : brl.format(n).replace(/^R\$\s?/, "");
}

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}
