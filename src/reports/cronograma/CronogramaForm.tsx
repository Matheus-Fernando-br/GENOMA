"use client";

import { useId, useState } from "react";
import { str } from "@/lib/format";
import type { ReportFormProps } from "@/reports/types";
import {
  DAYS,
  MAX_ENTRIES,
  MAX_TEXT,
  SUGGESTIONS,
  encode,
  entriesOf,
  maskTime,
  nextStart,
  normalizeTime,
  sortEntries,
  type DayId,
  type Entry,
} from "./schedule";

const input =
  "w-full rounded-lg border bg-white px-3 py-2 text-[15px] text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-genoma-500 focus:ring-4 focus:ring-genoma-500/15";

/** Campo de hora sempre em 24 h (o do navegador muda com o idioma e corta o texto). */
function TimeInput({
  value,
  label,
  onChange,
}: {
  value: string;
  label: string;
  onChange: (v: string) => void;
}) {
  return (
    <input
      inputMode="numeric"
      autoComplete="off"
      aria-label={label}
      placeholder="--:--"
      maxLength={5}
      className={`${input} border-neutral-300 px-2 text-center tabular-nums`}
      value={value}
      onChange={(e) => onChange(maskTime(e.target.value))}
      onBlur={(e) => {
        onChange(normalizeTime(e.target.value));
      }}
    />
  );
}

export default function CronogramaForm({ data, onChange, missing }: ReportFormProps) {
  const [day, setDay] = useState<DayId>("seg");
  const listId = useId();

  const entries = entriesOf(data[day]);
  const full = entries.length >= MAX_ENTRIES;
  const dayLabel = DAYS.find((d) => d.id === day)!.label;

  const save = (target: DayId, next: Entry[]) => onChange(target, next.map(encode));
  const update = (i: number, patch: Partial<Entry>) => save(day, entries.map((e, k) => (k === i ? { ...e, ...patch } : e)));
  const remove = (i: number) => save(day, entries.filter((_, k) => k !== i));
  const add = (text = "") => {
    if (!full) save(day, [...entries, { start: nextStart(entries), end: "", text }]);
  };

  const copyToAll = () => {
    if (!window.confirm(`Copiar a rotina de ${dayLabel} para todos os outros dias? Isso substitui o que já está neles.`)) return;
    for (const d of DAYS) if (d.id !== day) onChange(d.id, entries.map(encode));
  };
  const clearDay = () => {
    if (window.confirm(`Apagar todas as linhas de ${dayLabel}?`)) save(day, []);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* ------------------------------------------------------------------ aluno */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-5">
        <h2 className="mb-4 text-xs font-bold tracking-widest text-genoma-700 uppercase">Aluno</h2>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-neutral-800">
              Nome <span className="text-laranja-600">*</span>
            </span>
            <input
              className={`${input} ${missing.has("nome") ? "border-laranja-500" : "border-neutral-300"}`}
              value={str(data, "nome")}
              onChange={(e) => onChange("nome", e.target.value)}
              placeholder="Nome do aluno"
              autoComplete="off"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-neutral-800">
              Turma <span className="text-laranja-600">*</span>
            </span>
            <input
              className={`${input} ${missing.has("turma") ? "border-laranja-500" : "border-neutral-300"}`}
              value={str(data, "turma")}
              onChange={(e) => onChange("turma", e.target.value)}
              placeholder="Ex.: 701"
              autoComplete="off"
            />
          </label>
        </div>
      </section>

      {/* ------------------------------------------------------------------ rotina */}
      <section className="rounded-2xl border border-neutral-200 bg-white">
        <div className="border-b border-neutral-200 px-5 pt-5">
          <h2 className="text-xs font-bold tracking-widest text-genoma-700 uppercase">Rotina da semana</h2>
          <p className="mt-1 text-sm text-neutral-600">Escolha o dia e monte a sequência de horários. O documento sai sempre em ordem de horário.</p>

          <div className="-mb-px mt-4 grid grid-cols-5 gap-1" role="tablist" aria-label="Dia da semana">
            {DAYS.map((d) => {
              const n = entriesOf(data[d.id]).filter((e) => e.text.trim()).length;
              const active = d.id === day;
              return (
                <button
                  key={d.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={d.label}
                  onClick={() => setDay(d.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-t-lg border border-b-0 px-1 py-2.5 text-[13px] font-semibold transition sm:text-sm ${
                    active
                      ? "border-neutral-200 bg-white text-genoma-700"
                      : "border-transparent text-neutral-500 hover:bg-neutral-50 hover:text-genoma-700"
                  }`}
                >
                  <span className="sm:hidden">{d.short}</span>
                  <span className="hidden sm:inline">{d.label}</span>
                  <span
                    className={`rounded-full px-1.5 text-xs ${active ? "bg-genoma-50 text-genoma-700" : "bg-neutral-100 text-neutral-500"}`}
                  >
                    {n}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5" role="tabpanel" aria-label={dayLabel}>
          {entries.length === 0 ? (
            <p className="rounded-xl border border-dashed border-neutral-300 px-4 py-8 text-center text-sm text-neutral-500">
              Nenhuma linha em {dayLabel}. Adicione um horário abaixo.
            </p>
          ) : (
            <ul className="flex flex-col gap-2.5" data-testid="linhas">
              {entries.map((e, i) => (
                <li
                  key={i}
                  className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 sm:grid-cols-[4.5rem_auto_4.5rem_minmax(0,1fr)_auto]"
                >
                  <TimeInput label="Início" value={e.start} onChange={(v) => update(i, { start: v })} />
                  <span className="text-xs text-neutral-400" aria-hidden>
                    às
                  </span>
                  <TimeInput label="Fim (opcional)" value={e.end} onChange={(v) => update(i, { end: v })} />
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    aria-label="Remover linha"
                    className="btn-hover flex size-10 items-center justify-center rounded-lg text-neutral-400 hover:bg-red-50 hover:text-red-600 sm:order-5"
                  >
                    <svg viewBox="0 0 20 20" fill="currentColor" className="size-4" aria-hidden>
                      <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94z" />
                    </svg>
                  </button>
                  <input
                    list={listId}
                    aria-label="Atividade"
                    maxLength={MAX_TEXT}
                    placeholder="Atividade"
                    className={`${input} col-span-4 border-neutral-300 uppercase sm:order-4 sm:col-span-1`}
                    value={e.text}
                    onChange={(ev) => update(i, { text: ev.target.value })}
                  />
                </li>
              ))}
            </ul>
          )}

          <datalist id={listId}>
            {SUGGESTIONS.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => add()}
              disabled={full}
              className="btn-hover inline-flex items-center gap-1.5 rounded-lg bg-genoma-500 px-3.5 py-2 text-sm font-bold text-white hover:bg-genoma-600 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-400"
            >
              <span aria-hidden className="text-base leading-none">
                +
              </span>
              Adicionar horário
            </button>
            <button
              type="button"
              onClick={() => save(day, sortEntries(entries))}
              disabled={entries.length < 2}
              className="btn-hover rounded-lg px-3 py-2 text-sm font-semibold text-neutral-600 hover:bg-neutral-100 disabled:cursor-not-allowed disabled:text-neutral-300"
            >
              Ordenar por horário
            </button>
            <span className="text-xs text-neutral-500">
              {entries.length} de {MAX_ENTRIES} linhas
            </span>
          </div>

          <div className="mt-4">
            <p className="mb-2 text-xs font-semibold tracking-wide text-neutral-500 uppercase">Atalhos</p>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => add(s)}
                  disabled={full}
                  className="btn-hover rounded-full border border-neutral-300 bg-white px-3 py-1 text-xs font-semibold text-neutral-700 hover:border-genoma-500 hover:text-genoma-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  + {s}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2 border-t border-neutral-100 pt-4 text-sm">
            <button
              type="button"
              onClick={copyToAll}
              disabled={entries.length === 0}
              className="btn-hover rounded-lg border border-genoma-500 px-3 py-2 font-semibold text-genoma-700 hover:bg-genoma-50 disabled:cursor-not-allowed disabled:border-neutral-200 disabled:text-neutral-400"
            >
              Copiar {dayLabel} para os outros dias
            </button>
            <button
              type="button"
              onClick={clearDay}
              disabled={entries.length === 0}
              className="btn-hover rounded-lg px-3 py-2 font-semibold text-neutral-600 hover:bg-neutral-100 disabled:cursor-not-allowed disabled:text-neutral-300"
            >
              Limpar {dayLabel}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
