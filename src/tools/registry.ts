import type { ReportCardInfo } from "@/reports/types";

/** Ferramentas auxiliares exibidas como cards na tela inicial (mesmo componente dos relatórios). */
export interface ToolDefinition extends Omit<ReportCardInfo, "slug"> {
  href: string;
}

export const tools: ToolDefinition[] = [
  {
    href: "/leitor-codigo-barras",
    title: "Leitor de Código de Barras",
    description:
      "Aproxime a folha da webcam, leia o código de barras automaticamente e copie o número com um clique.",
    image: "/tools/leitor.svg",
    imageAlt: "Ícone de leitor de código de barras",
    badge: "Webcam",
  },
];
