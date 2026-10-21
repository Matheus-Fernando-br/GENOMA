import { slugify, str } from "@/lib/format";
import type { ReportDefinition } from "@/reports/types";
import EventoDocument from "./EventoDocument";

const evento: ReportDefinition = {
  slug: "solicitacao-evento",
  title: "Solicitação e Autorização de Evento",
  description:
    "Formulário padrão para solicitar a realização de eventos pedagógicos, institucionais, culturais ou esportivos, com custos, fornecedores e autorização.",
  image: "/reports/evento.svg",
  imageAlt: "Ícone de calendário com estrela",
  badge: "4 páginas",
  fileName: (data) =>
    ["Solicitacao-Evento", slugify(str(data, "nomeEvento"))].filter(Boolean).join("_"),
  Document: EventoDocument,
  sections: [
    {
      title: "Identificação",
      fields: [
        { id: "sede", type: "text", label: "Sede / Unidade", defaultValue: "Colégio Genoma Timóteo", required: true },
        { id: "gestor", type: "text", label: "Gestor responsável", required: true },
        { id: "dataSolicitacao", type: "date", label: "Data da solicitação", required: true },
        { id: "dataEvento", type: "date", label: "Data prevista do evento", required: true },
      ],
    },
    {
      title: "1. Dados do evento",
      fields: [
        { id: "nomeEvento", type: "text", label: "Nome do evento", required: true, full: true },
        {
          id: "tipoEvento",
          type: "choice",
          label: "Tipo de evento",
          options: ["Pedagógico", "Institucional", "Comemorativo", "Esportivo", "Cultural", "Outro"],
          otherOption: "Outro",
          full: true,
        },
        {
          id: "publicoAlvo",
          type: "choice",
          label: "Público-alvo",
          multiple: true,
          options: ["Alunos", "Famílias", "Colaboradores", "Comunidade", "Outro"],
          otherOption: "Outro",
          full: true,
        },
        { id: "local", type: "text", label: "Local de realização", full: true },
        { id: "horario", type: "text", label: "Horário previsto", placeholder: "Ex.: 19h às 22h" },
        { id: "participantes", type: "text", label: "Quantidade estimada de participantes", placeholder: "Ex.: 250" },
      ],
    },
    {
      title: "2. Justificativa, objetivo e programação",
      fields: [
        { id: "motivo", type: "textarea", label: "Motivo / Justificativa do evento", rows: 4, full: true },
        { id: "objetivo", type: "textarea", label: "Objetivo / Resultado esperado", rows: 3, full: true },
        { id: "descricao", type: "textarea", label: "Descrição do evento e programação prevista", rows: 4, full: true },
      ],
    },
    {
      title: "3. Estrutura, custos e fornecedores",
      fields: [
        {
          id: "estrutura",
          type: "textarea",
          label: "Estrutura, materiais, serviços e demais necessidades para realização",
          help: "Uma linha do modelo por item — use Enter para separar.",
          rows: 6,
          full: true,
        },
        { id: "valoresPagos", type: "currency", label: "Valores pagos" },
        { id: "valoresRestantes", type: "currency", label: "Valores restantes" },
        { id: "valorTotal", type: "currency", label: "Valor total" },
        { id: "receitaTotal", type: "currency", label: "Receita total" },
        { id: "valorGasto", type: "currency", label: "Valor gasto" },
        {
          id: "lucro",
          type: "currency",
          label: "Lucro",
          help: "Deixe em branco para calcular automaticamente (receita − gasto).",
        },
        { id: "fornecedores", type: "text", label: "Fornecedores / Prestadores previstos (se houver)", full: true },
        { id: "valorEstimado", type: "currency", label: "Valor estimado total do evento" },
        {
          id: "orcamentos",
          type: "choice",
          label: "Orçamentos / documentos anexados",
          options: ["Sim", "Não", "Não se aplica"],
        },
      ],
    },
    {
      title: "5. Autorização",
      description: "Normalmente preenchida à mão pela direção. Preencha apenas se a decisão já foi tomada.",
      optional: true,
      fields: [
        {
          id: "decisao",
          type: "choice",
          label: "Decisão",
          options: ["Autorizado", "Autorizado com ressalvas", "Não autorizado"],
          full: true,
        },
        { id: "ressalvas", type: "textarea", label: "Ressalvas / Observações", rows: 3, full: true },
        { id: "dataAutorizacao", type: "date", label: "Data da autorização" },
      ],
    },
  ],
};

export default evento;
