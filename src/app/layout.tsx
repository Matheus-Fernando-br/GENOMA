import type { Metadata, Viewport } from "next";
import { anton, carlito, outfit } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Colégio Genoma Timóteo — Relatórios",
    template: "%s · Colégio Genoma Timóteo",
  },
  description: "Geração de formulários e relatórios institucionais do Colégio Genoma Timóteo — Rede Genoma Sistema de Ensino.",
};

export const viewport: Viewport = {
  themeColor: "#019956",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${outfit.variable} ${carlito.variable} ${anton.variable}`}>
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
