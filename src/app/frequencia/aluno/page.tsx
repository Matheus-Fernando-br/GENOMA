import type { Metadata } from "next";
import { Suspense } from "react";
import RelatorioAluno from "@/components/frequencia/RelatorioAluno";

export const metadata: Metadata = { title: "Relatório de frequência do aluno" };

export default function RelatorioAlunoPage() {
  return (
    <Suspense>
      <RelatorioAluno />
    </Suspense>
  );
}
