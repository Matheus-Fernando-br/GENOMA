import { slugify, str } from "@/lib/format";
import type { ReportDefinition } from "@/reports/types";
import CronogramaDocument from "./CronogramaDocument";
import CronogramaForm from "./CronogramaForm";
import { baseDefaults } from "./schedule";

const cronograma: ReportDefinition = {
  slug: "cronograma-estudos",
  section: "cronograma",
  title: "Cronograma de Estudos",
  description:
    "Monte o cronograma semanal de estudos do aluno, com a rotina de cada dia da semana, e gere o documento pronto para imprimir ou salvar em PDF.",
  image: "/reports/cronograma.svg",
  imageAlt: "Ícone de calendário semanal",
  badge: "Psicologia",
  pageWidth: 1280,
  printHint: "Na janela de impressão, escolha “Salvar como PDF”. O papel já vem no formato do cronograma (16:9), sem margens.",
  fileName: (data) => ["Cronograma", slugify(str(data, "nome")), slugify(str(data, "turma"))].filter(Boolean).join("_"),
  Document: CronogramaDocument,
  Form: CronogramaForm,
  defaults: baseDefaults(),
  // os campos de aluno são preenchidos pelo formulário próprio; ficam aqui para a checagem de obrigatórios
  sections: [
    {
      title: "Aluno",
      fields: [
        { id: "nome", type: "text", label: "Nome do aluno", required: true },
        { id: "turma", type: "text", label: "Turma", required: true },
      ],
    },
  ],
};

export default cronograma;
