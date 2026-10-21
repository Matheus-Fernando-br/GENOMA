import { Carlito, Outfit } from "next/font/google";

/** Fonte do modelo "Solicitação e Autorização de Evento" (estilo Normal do .docx). */
export const outfit = Outfit({
  subsets: ["latin", "latin-ext"],
  variable: "--font-outfit",
  display: "block",
});

/** Métrica idêntica à Calibri, fonte do modelo "Solicitação de Compra, Serviço ou Reforma". */
export const carlito = Carlito({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "700"],
  variable: "--font-carlito",
  display: "block",
});

/**
 * Posição da linha de base (com line-height: 1) como fração do tamanho da fonte.
 * baseline = size * (1 + ascent - descent) / 2, medido no Chromium.
 */
export const BASELINE = {
  outfit: 0.87,
  carlito: 0.84,
} as const;
