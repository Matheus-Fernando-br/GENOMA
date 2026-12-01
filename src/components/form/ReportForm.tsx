"use client";

import { useState } from "react";
import { formatCurrency, list, str } from "@/lib/format";
import type { ChoiceField, Field, FieldSection, ReportData } from "@/reports/types";

interface Props {
  sections: FieldSection[];
  data: ReportData;
  onChange: (id: string, value: string | string[]) => void;
  /** ids de campos cujo conteúdo não cabe no espaço do modelo */
  overflows: Set<string>;
  missing: Set<string>;
}

const inputBase =
  "w-full rounded-lg border bg-white px-3 py-2 text-[15px] text-neutral-900 shadow-sm transition outline-none placeholder:text-neutral-400 focus:border-genoma-500 focus:ring-4 focus:ring-genoma-500/15";

export default function ReportForm({ sections, data, onChange, overflows, missing }: Props) {
  return (
    <div className="flex flex-col gap-5">
      {sections.map((section) => (
        <Section key={section.title} section={section} data={data} onChange={onChange} overflows={overflows} missing={missing} />
      ))}
    </div>
  );
}

function Section({ section, ...rest }: Omit<Props, "sections"> & { section: FieldSection }) {
  const filled = section.fields.some((f) => {
    const v = rest.data[f.id];
    return Array.isArray(v) ? v.length > 0 : Boolean(v);
  });
  const [open, setOpen] = useState(!section.optional || filled);

  return (
    <section className="overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => section.optional && setOpen((o) => !o)}
        className={`flex w-full items-center justify-between gap-3 border-l-4 border-genoma-500 bg-genoma-50/60 px-5 py-3 text-left ${
          section.optional ? "cursor-pointer hover:bg-genoma-50" : "cursor-default"
        }`}
        aria-expanded={open}
      >
        <span>
          <span className="block text-[15px] font-bold tracking-wide text-genoma-700 uppercase">{section.title}</span>
          {section.description && <span className="mt-0.5 block text-xs text-neutral-600">{section.description}</span>}
        </span>
        {section.optional && (
          <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-laranja-600 ring-1 ring-laranja-100">
            {open ? "Recolher" : "Opcional · abrir"}
          </span>
        )}
      </button>
      {open && (
        <div className="grid gap-x-4 gap-y-5 p-5 sm:grid-cols-2">
          {section.fields.map((field) => (
            <FieldControl
              key={field.id}
              field={field}
              data={rest.data}
              onChange={rest.onChange}
              overflow={overflows(rest.overflows, field)}
              missing={rest.missing.has(field.id)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function overflows(set: Set<string>, field: Field) {
  return set.has(field.id) || (field.type === "choice" && field.otherOption ? set.has(`${field.id}Outro`) : false);
}

function FieldControl({
  field,
  data,
  onChange,
  overflow,
  missing,
}: {
  field: Field;
  data: ReportData;
  onChange: Props["onChange"];
  overflow: boolean;
  missing: boolean;
}) {
  const id = `f-${field.id}`;
  const border = overflow ? "border-red-400" : missing ? "border-laranja-500" : "border-neutral-300";

  return (
    <div className={field.full || field.type === "textarea" ? "sm:col-span-2" : undefined}>
      <label htmlFor={field.type === "choice" ? undefined : id} className="mb-1.5 block text-sm font-semibold text-neutral-800">
        {field.label}
        {field.required && <span className="ml-0.5 text-laranja-600">*</span>}
      </label>

      {field.type === "choice" ? (
        <Choice field={field} data={data} onChange={onChange} />
      ) : field.type === "textarea" ? (
        <textarea
          id={id}
          rows={field.rows ?? 3}
          className={`${inputBase} ${border} resize-y leading-relaxed`}
          placeholder={field.placeholder}
          value={str(data, field.id)}
          onChange={(e) => onChange(field.id, e.target.value)}
        />
      ) : field.type === "currency" ? (
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm font-semibold text-neutral-500">
            R$
          </span>
          <input
            id={id}
            inputMode="decimal"
            className={`${inputBase} ${border} pl-10`}
            placeholder={field.placeholder ?? "0,00"}
            value={str(data, field.id).replace(/^R\$\s?/, "")}
            onChange={(e) => onChange(field.id, e.target.value.replace(/[^\d.,]/g, ""))}
            onBlur={(e) => {
              const v = e.target.value;
              if (v) onChange(field.id, formatCurrency(v).replace(/^R\$\s?/, ""));
            }}
          />
        </div>
      ) : (
        <input
          id={id}
          type={field.type === "date" ? "date" : field.type === "time" ? "time" : "text"}
          inputMode={field.type === "number" ? "numeric" : undefined}
          className={`${inputBase} ${border}`}
          placeholder={field.placeholder}
          value={str(data, field.id)}
          onChange={(e) => onChange(field.id, e.target.value)}
        />
      )}

      {overflow ? (
        <p className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-red-600" role="alert">
          <span aria-hidden>⚠</span>
          O texto não cabe no espaço deste campo no modelo oficial. Resuma o conteúdo — o excedente não será impresso.
        </p>
      ) : (
        field.help && <p className="mt-1.5 text-xs text-neutral-500">{field.help}</p>
      )}
    </div>
  );
}

function Choice({ field, data, onChange }: { field: ChoiceField; data: ReportData; onChange: Props["onChange"] }) {
  const selected = list(data, field.id);
  const toggle = (option: string) => {
    if (field.multiple) {
      onChange(field.id, selected.includes(option) ? selected.filter((o) => o !== option) : [...selected, option]);
    } else {
      onChange(field.id, selected.includes(option) ? [] : [option]);
    }
  };
  const otherId = `${field.id}Outro`;
  const showOther = field.otherOption && selected.includes(field.otherOption);

  return (
    <div>
      <div className="flex flex-wrap gap-2" role={field.multiple ? "group" : "radiogroup"} aria-label={field.label}>
        {field.options.map((option) => {
          const active = selected.includes(option);
          return (
            <button
              key={option}
              type="button"
              role={field.multiple ? "checkbox" : "radio"}
              aria-checked={active}
              onClick={() => toggle(option)}
              className={`btn-hover inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition focus-visible:ring-4 focus-visible:ring-genoma-500/20 focus-visible:outline-none ${
                active
                  ? "border-genoma-500 bg-genoma-50 text-genoma-700"
                  : "border-neutral-300 bg-white text-neutral-700 hover:border-genoma-500/60"
              }`}
            >
              <span
                className={`flex size-4 items-center justify-center border-[1.5px] ${
                  field.multiple ? "rounded-[3px]" : "rounded-full"
                } ${active ? "border-genoma-500 bg-genoma-500 text-white" : "border-laranja-500"}`}
                aria-hidden
              >
                {active && (
                  <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M2.5 6.2 5 8.5l4.5-5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
              {option}
            </button>
          );
        })}
      </div>
      {showOther && (
        <input
          className={`${inputBase} mt-2 border-neutral-300`}
          placeholder="Especifique…"
          aria-label={`${field.label} — especifique`}
          value={str(data, otherId)}
          onChange={(e) => onChange(otherId, e.target.value)}
        />
      )}
    </div>
  );
}
