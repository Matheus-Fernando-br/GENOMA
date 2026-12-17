"use client";

import { useEffect, type ReactNode } from "react";
import Icone, { type NomeIcone } from "./icones";

export const campo =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2.5 text-[15px] text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-genoma-500 focus:ring-4 focus:ring-genoma-500/15 disabled:bg-neutral-100";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-neutral-200 bg-white ${className}`}>{children}</section>;
}

export function Titulo({ children, acao, icone }: { children: ReactNode; acao?: ReactNode; icone?: NomeIcone }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-xs font-bold tracking-widest text-genoma-700 uppercase">
        {icone && <Icone nome={icone} className="size-4" />}
        {children}
      </h2>
      {acao}
    </div>
  );
}

type Variante = "primario" | "secundario" | "perigo" | "fantasma" | "laranja";
const VARIANTES: Record<Variante, string> = {
  primario: "bg-genoma-500 text-white hover:bg-genoma-600 disabled:bg-neutral-200 disabled:text-neutral-400",
  laranja: "bg-laranja-500 text-white hover:bg-laranja-600 disabled:bg-neutral-200 disabled:text-neutral-400",
  secundario: "border border-genoma-500 text-genoma-700 hover:bg-genoma-50 disabled:border-neutral-200 disabled:text-neutral-400",
  perigo: "border border-red-300 text-red-700 hover:bg-red-50 disabled:border-neutral-200 disabled:text-neutral-400",
  fantasma: "text-neutral-600 hover:bg-neutral-100 disabled:text-neutral-300",
};

export function Botao({
  variante = "primario",
  className = "",
  ...p
}: { variante?: Variante } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...p}
      className={`btn-hover inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold focus-visible:ring-4 focus-visible:ring-genoma-500/25 focus-visible:outline-none disabled:cursor-not-allowed ${VARIANTES[variante]} ${className}`}
    />
  );
}

export function Aviso({ tipo = "info", children }: { tipo?: "info" | "erro" | "sucesso" | "alerta"; children: ReactNode }) {
  const cores = {
    info: "border-genoma-100 bg-genoma-50 text-genoma-900",
    sucesso: "border-genoma-500/30 bg-genoma-50 text-genoma-900",
    erro: "border-red-200 bg-red-50 text-red-700",
    alerta: "border-laranja-100 bg-laranja-50 text-laranja-700",
  } as const;
  const icone: NomeIcone = tipo === "erro" || tipo === "alerta" ? "alerta" : tipo === "sucesso" ? "check" : "info";
  return (
    <div role={tipo === "erro" ? "alert" : "status"} className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${cores[tipo]}`}>
      <Icone nome={icone} className="mt-0.5 size-4" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function Selo({ children, cor = "neutro" }: { children: ReactNode; cor?: "ok" | "alerta" | "erro" | "neutro" }) {
  const c = {
    ok: "bg-genoma-50 text-genoma-700 ring-genoma-500/20",
    alerta: "bg-laranja-50 text-laranja-700 ring-laranja-500/20",
    erro: "bg-red-50 text-red-700 ring-red-500/20",
    neutro: "bg-neutral-100 text-neutral-600 ring-neutral-300/40",
  }[cor];
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${c}`}>{children}</span>;
}

export function Spinner({ texto }: { texto?: string }) {
  return (
    <div className="flex items-center gap-3 text-sm text-neutral-500" role="status">
      <span className="size-5 animate-spin rounded-full border-2 border-neutral-300 border-t-genoma-500" aria-hidden />
      {texto ?? "Carregando…"}
    </div>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-neutral-300 px-4 py-8 text-center text-sm text-neutral-500">{children}</p>;
}

export function Kpi({ rotulo, valor, detalhe, cor, icone }: { rotulo: string; valor: ReactNode; detalhe?: ReactNode; cor?: "ok" | "erro" | "alerta"; icone?: NomeIcone }) {
  const t = cor === "erro" ? "text-red-600" : cor === "alerta" ? "text-laranja-600" : cor === "ok" ? "text-genoma-600" : "text-neutral-900";
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-4">
      <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-neutral-500 uppercase">
        {icone && <Icone nome={icone} className={`size-4 ${t}`} />}
        {rotulo}
      </p>
      <p className={`mt-1 text-3xl font-semibold tabular-nums ${t}`}>{valor}</p>
      {detalhe && <p className="mt-0.5 text-xs text-neutral-500">{detalhe}</p>}
    </div>
  );
}

/** Janela sobre a página (fecha com Esc ou clicando fora). */
export function Modal({ aberto, onFechar, titulo, children, largura = "max-w-2xl" }: { aberto: boolean; onFechar: () => void; titulo: string; children: ReactNode; largura?: string }) {
  useEffect(() => {
    if (!aberto) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onFechar();
    window.addEventListener("keydown", k);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", k);
      document.body.style.overflow = antes;
    };
  }, [aberto, onFechar]);
  if (!aberto) return null;
  return (
    <div className="anim-fundo fixed inset-0 z-50 flex items-end justify-center bg-neutral-900/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <div role="dialog" aria-modal="true" aria-label={titulo} className={`anim-modal flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl ${largura}`}>
        <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-5 py-4">
          <h2 className="text-lg font-semibold text-neutral-900">{titulo}</h2>
          <button type="button" onClick={onFechar} aria-label="Fechar" className="flex size-10 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100">
            <Icone nome="x" className="size-5" />
          </button>
        </div>
        <div className="overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

/** Botão "Editar" em laranja (cor da logo) com lápis: destaca a ação de editar. */
export function BotaoEditar({ onClick, className = "", rotulo = "Editar", ...p }: { onClick: () => void; rotulo?: string; className?: string } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick">) {
  return (
    <button
      type="button"
      {...p}
      onClick={onClick}
      className={`btn-hover inline-flex items-center justify-center gap-1.5 rounded-lg bg-laranja-500 px-3.5 py-2 text-sm font-bold text-white hover:bg-laranja-600 focus-visible:ring-4 focus-visible:ring-laranja-500/30 focus-visible:outline-none ${className}`}
    >
      <Icone nome="lapis" className="size-4" />
      {rotulo}
    </button>
  );
}
