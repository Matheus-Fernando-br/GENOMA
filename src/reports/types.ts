import type { ComponentType } from "react";

/** Valores preenchidos pelo usuário, indexados pelo `id` de cada campo. */
export type ReportData = Record<string, string | string[] | undefined>;

interface BaseField {
  id: string;
  label: string;
  help?: string;
  placeholder?: string;
  required?: boolean;
  /** Ocupa a linha inteira do grid do formulário. */
  full?: boolean;
  /** Valor inicial de um formulário novo. */
  defaultValue?: string;
}

export interface TextField extends BaseField {
  type: "text" | "date" | "time" | "number" | "currency";
}

export interface TextareaField extends BaseField {
  type: "textarea";
  rows?: number;
}

export interface ChoiceField extends BaseField {
  type: "choice";
  options: string[];
  multiple?: boolean;
  /** Opção que libera um campo de texto livre (ex.: "Outro"). Seu texto fica em `${id}Outro`. */
  otherOption?: string;
}

export type Field = TextField | TextareaField | ChoiceField;

export interface FieldSection {
  title: string;
  description?: string;
  /** Seções opcionais aparecem recolhidas no formulário. */
  optional?: boolean;
  fields: Field[];
}

export interface ReportDocumentProps {
  data: ReportData;
}

/** Props de um formulário próprio (quando os campos simples não bastam, ex.: o cronograma). */
export interface ReportFormProps {
  data: ReportData;
  onChange: (id: string, value: string | string[]) => void;
  /** ids de campos obrigatórios em branco, destacados após uma tentativa de gerar o documento */
  missing: Set<string>;
}

/** Metadados exibidos no card da tela inicial. Basta isto para cadastrar um card. */
export interface ReportCardInfo {
  slug: string;
  title: string;
  description: string;
  /** Caminho de imagem em /public ou URL. */
  image: string;
  imageAlt?: string;
  /** Etiqueta curta no card, ex.: "2 páginas". */
  badge?: string;
}

export interface ReportDefinition extends ReportCardInfo {
  /** Onde o card aparece na tela inicial. Padrão: "relatorio". */
  section?: "cronograma" | "relatorio";
  /** Nome base do arquivo PDF gerado. */
  fileName: (data: ReportData) => string;
  sections: FieldSection[];
  /** Formulário próprio; quando informado, substitui o formulário gerado a partir de `sections`. */
  Form?: ComponentType<ReportFormProps>;
  /** Valores iniciais de um formulário novo (somados aos `defaultValue` dos campos). */
  defaults?: ReportData;
  /** Largura da folha em px (96 dpi). Padrão: A4 em pé (794). */
  pageWidth?: number;
  /** Texto da dica de impressão exibida sob o botão de gerar. */
  printHint?: string;
  Document: ComponentType<ReportDocumentProps>;
}
