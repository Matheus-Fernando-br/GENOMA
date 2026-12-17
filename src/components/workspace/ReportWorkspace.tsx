"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { OverflowContext } from "@/components/document/primitives";
import ReportForm from "@/components/form/ReportForm";
import SiteHeader from "@/components/SiteHeader";
import { getReport } from "@/reports/registry";
import type { ReportData } from "@/reports/types";
import DocumentPreview from "./DocumentPreview";
import PrintPortal from "./PrintPortal";

const storageKey = (slug: string) => `genoma:rascunho:${slug}`;

function defaults(slug: string): ReportData {
  const report = getReport(slug);
  const data: ReportData = {};
  report?.sections.flatMap((s) => s.fields).forEach((f) => {
    if (f.defaultValue) data[f.id] = f.defaultValue;
  });
  // cópia, para que editar o rascunho nunca altere os valores-padrão do modelo
  for (const [k, v] of Object.entries(report?.defaults ?? {})) data[k] = Array.isArray(v) ? [...v] : v;
  return data;
}

function loadDraft(slug: string): ReportData {
  try {
    const raw = localStorage.getItem(storageKey(slug));
    return raw ? (JSON.parse(raw) as ReportData) : defaults(slug);
  } catch {
    return defaults(slug);
  }
}

export default function ReportWorkspace({ slug, blank = false }: { slug: string; blank?: boolean }) {
  const report = getReport(slug)!;
  const { Document, Form } = report;
  const pageWidth = report.pageWidth;
  const wide = (pageWidth ?? 0) > 900;

  const [data, setData] = useState<ReportData>({});
  const [loaded, setLoaded] = useState(false);
  const [overflowMap, setOverflowMap] = useState<Record<string, boolean>>({});
  const [tab, setTab] = useState<"form" | "preview">("form");
  const [showMissing, setShowMissing] = useState(false);

  useEffect(() => {
    if (!blank) setData(loadDraft(slug));
    setLoaded(true);
  }, [slug, blank]);

  useEffect(() => {
    if (!loaded || blank) return;
    try {
      localStorage.setItem(storageKey(slug), JSON.stringify(data));
    } catch {
      /* armazenamento indisponível: o rascunho apenas não é lembrado */
    }
  }, [data, loaded, slug, blank]);

  const onChange = useCallback((id: string, value: string | string[]) => {
    setData((d) => ({ ...d, [id]: value }));
  }, []);

  const reportOverflow = useCallback((id: string, overflow: boolean) => {
    setOverflowMap((m) => (Boolean(m[id]) === overflow ? m : { ...m, [id]: overflow }));
  }, []);

  const overflows = useMemo(
    () => new Set(Object.keys(overflowMap).filter((k) => overflowMap[k]).map((k) => k.split(":")[0])),
    [overflowMap],
  );

  const requiredMissing = useMemo(
    () =>
      report.sections
        .flatMap((s) => s.fields)
        .filter((f) => f.required)
        .filter((f) => {
          const v = data[f.id];
          return Array.isArray(v) ? v.length === 0 : !v;
        }),
    [report, data],
  );

  const print = () => {
    if (!blank && requiredMissing.length > 0) {
      setShowMissing(true);
      const ok = window.confirm(
        `Campos obrigatórios em branco:\n• ${requiredMissing.map((f) => f.label).join("\n• ")}\n\nGerar o documento mesmo assim?`,
      );
      if (!ok) return;
    }
    if (overflows.size > 0) {
      const ok = window.confirm(
        "Alguns textos não cabem no espaço do modelo e serão cortados na impressão.\n\nGerar o documento mesmo assim?",
      );
      if (!ok) return;
    }
    const previous = document.title;
    document.title = blank ? `${report.fileName({})}_em-branco` : report.fileName(data);
    const restore = () => {
      document.title = previous;
      window.removeEventListener("afterprint", restore);
    };
    window.addEventListener("afterprint", restore);
    window.print();
  };

  const clear = () => {
    if (window.confirm("Apagar todos os dados preenchidos deste relatório?")) {
      setData(defaults(slug));
      setShowMissing(false);
    }
  };

  const missingIds = useMemo(
    () => new Set(showMissing ? requiredMissing.map((f) => f.id) : []),
    [showMissing, requiredMissing],
  );

  const printButton = (
    <button
      type="button"
      onClick={print}
      className="btn-hover inline-flex shrink-0 items-center gap-2 rounded-lg bg-laranja-500 whitespace-nowrap px-4 py-2.5 text-sm font-bold text-white shadow-sm shadow-laranja-700/30 transition hover:bg-laranja-600 focus-visible:ring-4 focus-visible:ring-laranja-500/40 focus-visible:outline-none"
    >
      <svg viewBox="0 0 20 20" fill="currentColor" className="size-4" aria-hidden>
        <path
          fillRule="evenodd"
          d="M5 2.75C5 1.784 5.784 1 6.75 1h6.5c.966 0 1.75.784 1.75 1.75v3.552c.377.046.752.097 1.126.153A2.212 2.212 0 0 1 18 8.653v4.097A2.25 2.25 0 0 1 15.75 15h-.241l.305 1.984A1.75 1.75 0 0 1 14.084 19H5.915a1.75 1.75 0 0 1-1.73-2.016L4.492 15H4.25A2.25 2.25 0 0 1 2 12.75V8.653c0-1.082.775-2.034 1.874-2.198.374-.056.75-.107 1.127-.153L5 6.25v-3.5Zm8.5 3.397a41.533 41.533 0 0 0-7 0V2.75a.25.25 0 0 1 .25-.25h6.5a.25.25 0 0 1 .25.25v3.397ZM6.608 12.5a.25.25 0 0 0-.247.212l-.693 4.5a.25.25 0 0 0 .247.288h8.17a.25.25 0 0 0 .246-.288l-.692-4.5a.25.25 0 0 0-.247-.212H6.608Z"
          clipRule="evenodd"
        />
      </svg>
      {blank ? (
        <>
          <span className="sm:hidden">Imprimir</span>
          <span className="hidden sm:inline">Imprimir em branco</span>
        </>
      ) : (
        <>
          <span className="sm:hidden">Gerar PDF</span>
          <span className="hidden sm:inline">Gerar PDF / Imprimir</span>
        </>
      )}
    </button>
  );

  const doc = <Document data={data} />;

  return (
    <>
      <SiteHeader>
        <div className="flex items-center gap-2">
          {!blank && (
            <button
              type="button"
              onClick={clear}
              className="btn-hover hidden rounded-lg px-3 py-2.5 text-sm font-semibold text-neutral-600 transition hover:bg-neutral-100 sm:block"
            >
              Limpar
            </button>
          )}
          {printButton}
        </div>
      </SiteHeader>

      <main className="mx-auto max-w-7xl px-4 pt-6 pb-16 sm:px-6 print:hidden">
        <nav className="mb-4 text-sm" aria-label="Navegação">
          <Link href="/" className="inline-flex items-center py-2 pr-3 font-medium text-genoma-700 hover:underline">
            ← Início
          </Link>
        </nav>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-laranja-600 uppercase">
              {blank ? "Modelo em branco" : report.section === "cronograma" ? "Setor de Psicologia" : "Formulário Padrão — Rede Genoma"}
            </p>
            <h1 className="text-2xl font-semibold tracking-tight text-genoma-900 sm:text-3xl">{report.title}</h1>
          </div>
          {!blank && (
            <Link
              href={`/relatorios/${slug}/modelo`}
              className="inline-flex items-center py-2 text-sm font-semibold text-genoma-700 underline-offset-4 hover:underline"
            >
              Ver modelo em branco
            </Link>
          )}
        </div>

        {overflows.size > 0 && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="status">
            <strong>{overflows.size === 1 ? "1 campo excede" : `${overflows.size} campos excedem`}</strong> o espaço
            disponível no modelo oficial. O layout do documento é fixo para não distorcer o formulário — resuma os
            textos destacados em vermelho.
          </div>
        )}

        {!blank && (
          <div className="mb-4 grid grid-cols-2 rounded-xl bg-white p-1 shadow-sm ring-1 ring-black/5 lg:hidden" role="tablist">
            {(
              [
                ["form", "Preencher"],
                ["preview", "Visualizar"],
              ] as const
            ).map(([key, text]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  tab === key ? "bg-genoma-500 text-white" : "text-neutral-600"
                }`}
              >
                {text}
              </button>
            ))}
          </div>
        )}

        <OverflowContext.Provider value={reportOverflow}>
          <div className={blank ? "" : wide ? "grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]" : "grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]"}>
            {!blank && (
              <div className={tab === "form" ? "" : "hidden lg:block"}>
                {Form ? (
                  <Form data={data} onChange={onChange} missing={missingIds} />
                ) : (
                  <ReportForm
                    sections={report.sections}
                    data={data}
                    onChange={onChange}
                    overflows={overflows}
                    missing={missingIds}
                  />
                )}
                <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={clear}
                    className="btn-hover rounded-lg px-3 py-2.5 text-sm font-semibold text-neutral-600 transition hover:bg-neutral-200/60"
                  >
                    Limpar formulário
                  </button>
                  {printButton}
                </div>
                <p className="mt-3 text-right text-xs text-neutral-500">
                  {report.printHint ?? (
                    <>
                      Na janela de impressão, escolha <strong>“Salvar como PDF”</strong>, papel A4 e margens “Nenhuma”/padrão.
                    </>
                  )}
                </p>
              </div>
            )}
            <div className={blank || tab === "preview" ? "" : "hidden lg:block"}>
              <div className={blank ? (wide ? "mx-auto max-w-[1100px]" : "mx-auto max-w-[820px]") : "lg:sticky lg:top-24"}>
                <div
                  className={`rounded-2xl bg-neutral-200/70 p-3 ring-1 ring-black/5 sm:p-5 ${
                    blank ? "" : "lg:max-h-[calc(100vh-7.5rem)] lg:overflow-y-auto"
                  }`}
                >
                  <DocumentPreview width={pageWidth}>{doc}</DocumentPreview>
                </div>
              </div>
            </div>
          </div>
        </OverflowContext.Provider>
      </main>

      <PrintPortal>
        <Document data={data} />
      </PrintPortal>
    </>
  );
}
