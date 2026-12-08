/*
 * Modelo de dados do cronograma semanal. Cada dia é guardado como uma lista de textos
 * "inicio|fim|atividade" (ex.: "07:00|12:30|AULA GENOMA"), que cabe em ReportData e no rascunho salvo.
 */

export const DAYS = [
  { id: "seg", label: "Segunda", short: "Seg" },
  { id: "ter", label: "Terça", short: "Ter" },
  { id: "qua", label: "Quarta", short: "Qua" },
  { id: "qui", label: "Quinta", short: "Qui" },
  { id: "sex", label: "Sexta", short: "Sex" },
] as const;

export type DayId = (typeof DAYS)[number]["id"];

export interface Entry {
  start: string;
  end: string;
  text: string;
}

/** Máximo de linhas por dia: acima disso as caixas do cronograma ficariam ilegíveis. */
export const MAX_ENTRIES = 14;
export const MAX_TEXT = 34;

/** Atividades mais comuns, oferecidas como atalhos no formulário. */
export const SUGGESTIONS = [
  "AULA GENOMA",
  "ALMOÇO",
  "LANCHE",
  "REFORÇO ESCOLAR",
  "ESTUDO",
  "LIVRE",
  "JANTAR/LANCHE",
  "DORMIR",
] as const;

const SEP = "|";

export function encode(e: Entry): string {
  return [e.start, e.end, e.text].join(SEP);
}

export function decode(raw: string): Entry {
  const [start = "", end = "", ...rest] = raw.split(SEP);
  return { start, end, text: rest.join(SEP) };
}

export function entriesOf(value: string | string[] | undefined): Entry[] {
  const list = Array.isArray(value) ? value : value ? [value] : [];
  return list.map(decode);
}

const toMinutes = (t: string): number => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t);
  return m ? Number(m[1]) * 60 + Number(m[2]) : Number.POSITIVE_INFINITY;
};

/** Ordena por horário de início (linhas sem horário ficam no fim; empate mantém a ordem). */
export function sortEntries(entries: Entry[]): Entry[] {
  return entries
    .map((e, i) => ({ e, i }))
    .sort((a, b) => toMinutes(a.e.start) - toMinutes(b.e.start) || a.i - b.i)
    .map(({ e }) => e);
}

/** "07:00 às 12:30 - AULA GENOMA" (ou "21:00 - DORMIR" quando não há horário final). */
export function formatEntry(e: Entry): string {
  const text = e.text.trim().toUpperCase();
  const time = e.start && e.end ? `${e.start} às ${e.end}` : e.start || e.end;
  return time ? `${time} - ${text}` : text;
}

/** Linhas prontas para o documento: ignora linhas sem atividade e ordena por horário. */
export function scheduleLines(value: string | string[] | undefined): string[] {
  return sortEntries(entriesOf(value).filter((e) => e.text.trim() !== "")).map(formatEntry);
}

/** Próximo horário sugerido ao adicionar uma linha: o fim (ou início) da última. */
export function nextStart(entries: Entry[]): string {
  const last = entries[entries.length - 1];
  return last ? last.end || last.start || "" : "07:00";
}

/** Sequência-base de um dia de aula (as partes fixas do cronograma; a psicologia preenche o resto). */
export const BASE_DAY: Entry[] = [
  { start: "07:00", end: "12:30", text: "AULA GENOMA" },
  { start: "13:00", end: "13:30", text: "ALMOÇO" },
  { start: "20:00", end: "", text: "JANTAR/LANCHE" },
  { start: "21:00", end: "", text: "DORMIR" },
];

export function baseDefaults(): Record<DayId, string[]> {
  const encoded = BASE_DAY.map(encode);
  return { seg: [...encoded], ter: [...encoded], qua: [...encoded], qui: [...encoded], sex: [...encoded] };
}

/**
 * Máscara enquanto digita: "1330" → "13:30"; "930" → "9:30" (os dois primeiros dígitos passam de 23,
 * então a hora tem um dígito só); "133" → "13:3".
 */
export function maskTime(raw: string): string {
  const d = raw.replace(/\D/g, "").slice(0, 4);
  if (d.length <= 2) return d;
  if (Number(d.slice(0, 2)) <= 23) return `${d.slice(0, 2)}:${d.slice(2)}`;
  return `${d[0]}:${d.slice(1, 3)}`;
}

/** Ao sair do campo: "9" → "09:00", "9:30" ou "930" → "09:30", "13:3" → "13:30"; inválido vira vazio. */
export function normalizeTime(raw: string): string {
  let h: number;
  let m: number;
  const colon = raw.indexOf(":");
  if (colon >= 0) {
    const hs = raw.slice(0, colon).replace(/\D/g, "");
    const ms = raw.slice(colon + 1).replace(/\D/g, "").slice(0, 2);
    if (!hs) return "";
    h = Number(hs);
    m = ms ? Number((ms + "0").slice(0, 2)) : 0;
  } else {
    const d = raw.replace(/\D/g, "").slice(0, 4);
    if (!d) return "";
    if (d.length <= 2) {
      h = Number(d);
      m = 0;
    } else if (d.length === 3) {
      h = Number(d[0]);
      m = Number(d.slice(1));
    } else {
      h = Number(d.slice(0, 2));
      m = Number(d.slice(2));
    }
  }
  if (h > 23 || m > 59) return "";
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
