import type { Metadata } from "next";
import Link from "next/link";
import OfficeDownloads from "@/components/office/OfficeDownloads";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Pacote Office",
  description: "Word, Excel e Apresentações gratuitos para instalar nos computadores do Colégio Genoma Timóteo.",
};

export default function OfficePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 pt-6 pb-16 sm:px-6">
        <nav className="mb-4 text-sm" aria-label="Navegação">
          <Link href="/" className="inline-flex items-center py-2 pr-3 font-medium text-genoma-700 hover:underline">
            ← Início
          </Link>
        </nav>
        <div className="mb-8">
          <p className="text-xs font-semibold tracking-[0.18em] text-laranja-600 uppercase">Ferramenta</p>
          <h1 className="text-2xl font-semibold tracking-tight text-genoma-900 sm:text-3xl">Pacote Office</h1>
          <p className="mt-2 max-w-2xl text-neutral-600">
            Programas gratuitos para editar textos, planilhas e apresentações. Escolha um, clique em baixar e o arquivo de
            instalação começa a baixar direto.
          </p>
        </div>
        <OfficeDownloads />
      </main>
    </>
  );
}
