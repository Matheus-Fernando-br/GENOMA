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
  /** Nome base do arquivo PDF gerado. */
  fileName: (data: ReportData) => string;
  sections: FieldSection[];
  Document: ComponentType<ReportDocumentProps>;
}
