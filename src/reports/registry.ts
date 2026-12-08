import compra from "./compra";
import cronograma from "./cronograma";
import evento from "./evento";
import type { ReportDefinition } from "./types";

/**
 * Relatórios disponíveis. Para cadastrar um novo modelo, crie uma pasta em
 * `src/reports/<nome>` com `index.ts` (metadados + campos) e o componente do
 * documento, e adicione-o a esta lista — o card aparece automaticamente na tela inicial.
 */
export const reports: ReportDefinition[] = [cronograma, evento, compra];

export function getReport(slug: string): ReportDefinition | undefined {
  return reports.find((r) => r.slug === slug);
}
