import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import LoginFrequencia from "@/components/frequencia/LoginFrequencia";
import SiteHeader from "@/components/SiteHeader";

export const metadata: Metadata = { title: "Frequência dos alunos" };

export default function FrequenciaPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 pt-6 pb-16 sm:px-6">
        <nav className="mb-6 text-sm" aria-label="Navegação">
          <Link href="/" className="inline-flex items-center gap-1.5 rounded-lg py-2 pr-3 font-medium text-genoma-700 hover:underline">
            ← Início
          </Link>
        </nav>
        <Suspense>
          <LoginFrequencia />
        </Suspense>
      </main>
    </>
  );
}
