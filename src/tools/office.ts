/*
 * Pacote Office: WordCraft, GridCraft e DeckCraft (ArtCraft), programas livres (MIT ou Apache-2.0).
 * Os instaladores de Windows são os lançamentos oficiais, sem alteração; o SHA256 é o publicado por eles.
 *
 * Origem dos arquivos:
 *  - padrão: lançamentos oficiais da ArtCraft no GitHub (download direto);
 *  - "espelho": cópia em uma Release deste repositório (rode scripts/publicar-office.sh e defina
 *    NEXT_PUBLIC_OFFICE_SOURCE=espelho no ambiente do site).
 */

export const ARTCRAFT_APPS_URL = "https://getartcraft.com/apps";

const MIRROR = "https://github.com/Matheus-Fernando-br/GENOMA/releases/download/pacote-office-v1";

export interface OfficeApp {
  id: "wordcraft" | "gridcraft" | "deckcraft";
  /** Programa da Microsoft que ele substitui, como a equipe conhece. */
  kind: "Word" | "Excel" | "Apresentações";
  name: string;
  version: string;
  summary: string;
  features: string[];
  file: string;
  /** Tamanho do instalador em bytes. */
  bytes: number;
  sha256: string;
  icon: string;
  /** Página do programa no site da ArtCraft (Mac, Linux e outras versões). */
  siteUrl: string;
  sourceUrl: string;
}

const app = (a: Omit<OfficeApp, "file" | "siteUrl" | "sourceUrl"> & { id: OfficeApp["id"] }): OfficeApp => ({
  ...a,
  file: `${a.id}-${a.version}-windows-x64.msi`,
  siteUrl: `${ARTCRAFT_APPS_URL}/${a.id}`,
  sourceUrl: `https://github.com/storytold/${a.id}`,
});

export const officeApps: OfficeApp[] = [
  app({
    id: "wordcraft",
    kind: "Word",
    name: "WordCraft",
    version: "0.20.2",
    summary: "Editor de texto para documentos, trabalhos e relatórios.",
    features: [
      "Faixa de opções e estilos no jeito do Word",
      "Abre e salva arquivos .docx e exporta PDF",
      "Comentários e controle de alterações",
    ],
    bytes: 133136384,
    sha256: "bd3a4cb44923aa285b61489fe14d70a2070bdbb08b4dd556e4e266c08f26df61",
    icon: "/tools/office/word.svg",
  }),
  app({
    id: "gridcraft",
    kind: "Excel",
    name: "GridCraft",
    version: "0.20.0",
    summary: "Planilhas para notas, listas e cálculos.",
    features: [
      "Mais de 500 funções, gráficos e tabelas dinâmicas",
      "Abre e salva arquivos .xlsx",
      "Formatação condicional e validação de dados",
    ],
    bytes: 50204672,
    sha256: "1c257edf62fad88e4bf0a737e22a635230b9181cb4452725c0aeb69c4e7e388d",
    icon: "/tools/office/excel.svg",
  }),
  app({
    id: "deckcraft",
    kind: "Apresentações",
    name: "DeckCraft",
    version: "0.20.0",
    summary: "Slides para aulas, reuniões e eventos.",
    features: [
      "Temas, formas, transições e animações",
      "Modo apresentador com anotações",
      "Abre e salva arquivos .pptx e exporta PDF",
    ],
    bytes: 87953408,
    sha256: "4b0d6145aa062b7ad6343b4602b2cdfb3c35be062d22e39ff17f346062a84c56",
    icon: "/tools/office/slides.svg",
  }),
];

export type OfficeSource = "oficial" | "espelho";

export function officeSource(value = process.env.NEXT_PUBLIC_OFFICE_SOURCE): OfficeSource {
  return value === "espelho" ? "espelho" : "oficial";
}

/** Link de download direto do instalador para Windows (64 bits). */
export function windowsUrl(a: OfficeApp, source: OfficeSource = officeSource()): string {
  return source === "espelho"
    ? `${MIRROR}/${a.file}`
    : `https://github.com/storytold/${a.id}/releases/download/v${a.version}/${a.file}`;
}

export function sizeLabel(bytes: number): string {
  return `${Math.round(bytes / 1e6)} MB`;
}
