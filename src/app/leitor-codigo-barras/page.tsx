import type { Metadata } from "next";
import Link from "next/link";
import BarcodeScanner from "@/components/scanner/BarcodeScanner";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Leitor de Código de Barras",
  description: "Leia o código de barras de uma folha pela webcam e copie o número.",
};

export default function BarcodeReaderPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 pt-6 pb-16 sm:px-6">
        <nav className="mb-4 text-sm" aria-label="Navegação">
          <Link href="/" className="inline-flex items-center py-2 pr-3 font-medium text-genoma-700 hover:underline">
            ← Início
          </Link>
        </nav>
        <div className="mb-6">
          <p className="text-xs font-bold tracking-widest text-laranja-600 uppercase">Ferramenta</p>
          <h1 className="text-2xl font-extrabold text-genoma-900 sm:text-3xl">Leitor de Código de Barras</h1>
          <p className="mt-1 max-w-2xl text-sm text-neutral-600">
            Aproxime a folha da webcam. Quando o código for reconhecido, o número é exibido para você copiar.
          </p>
        </div>
        <BarcodeScanner />
      </main>
    </>
  );
}
