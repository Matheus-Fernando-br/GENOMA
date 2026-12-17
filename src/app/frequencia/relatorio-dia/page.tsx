import type { Metadata } from "next";
import { Suspense } from "react";
import RelatorioDia from "@/components/frequencia/RelatorioDia";

export const metadata: Metadata = { title: "Relatório diário de frequência" };

export default function RelatorioDiaPage() {
  return (
    <Suspense>
      <RelatorioDia />
    </Suspense>
  );
}
