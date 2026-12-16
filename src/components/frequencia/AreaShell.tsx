"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import SiteHeader from "@/components/SiteHeader";
import type { Sessao } from "@/lib/frequencia/api";
import { Botao } from "./ui";

/** Cabeçalho + moldura das áreas logadas. */
export default function AreaShell({
  sessao,
  sair,
  titulo,
  subtitulo,
  largura = "max-w-6xl",
  children,
}: {
  sessao: Sessao | null;
  sair: () => void;
  titulo: string;
  subtitulo?: string;
  largura?: string;
  children: ReactNode;
}) {
  return (
    <>
      <SiteHeader>
        {sessao && (
          <div className="flex items-center gap-3">
            <span className="hidden max-w-[14rem] truncate text-sm text-neutral-600 sm:block">
              <span className="text-neutral-400">Olá, </span>
              <strong className="text-neutral-800">{sessao.usuario.nome}</strong>
            </span>
            <Botao variante="secundario" onClick={sair} className="px-3 py-2">
              Sair
            </Botao>
          </div>
        )}
      </SiteHeader>
      <main className={`mx-auto px-4 pt-6 pb-24 sm:px-6 ${largura}`}>
        <nav className="mb-4 text-sm" aria-label="Navegação">
          <Link href="/" className="font-medium text-genoma-700 hover:underline">
            ← Início
          </Link>
        </nav>
        <div className="mb-6">
          <p className="text-xs font-semibold tracking-[0.18em] text-laranja-600 uppercase">Frequência</p>
          <h1 className="text-2xl font-semibold tracking-tight text-genoma-900 sm:text-3xl">{titulo}</h1>
          {subtitulo && <p className="mt-1 max-w-2xl text-sm text-neutral-600">{subtitulo}</p>}
        </div>
        {children}
      </main>
    </>
  );
}
