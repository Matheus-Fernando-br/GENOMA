import type { Metadata } from "next";
import { Suspense } from "react";
import RelatorioSemanal from "@/components/frequencia/RelatorioSemanal";

export const metadata: Metadata = { title: "Relatório semanal de frequência" };

export default function RelatorioPage() {
  return (
    <Suspense>
      <RelatorioSemanal />
    </Suspense>
  );
}
