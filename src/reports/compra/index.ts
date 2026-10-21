import { slugify, str } from "@/lib/format";
import type { ReportDefinition } from "@/reports/types";
import CompraDocument from "./CompraDocument";

const compra: ReportDefinition = {
  slug: "solicitacao-compra",
  title: "Solicitação de Compra, Serviço ou Reforma",
  description:
    "Formulário padrão para pedir compras, contratação de serviços, manutenções ou reformas, com justificativa, valores, fornecedores e autorização.",
  image: "/reports/compra.svg",
  imageAlt: "Ícone de carrinho de compras",
  badge: "2 páginas",
  fileName: (data) => ["Solicitacao-Compra", slugify(str(data, "objeto"))].filter(Boolean).join("_"),
  Document: CompraDocument,
  sections: [
    {
      title: "Identificação",
      fields: [
        { id: "sede", type: "text", label: "Sede / Unidade", defaultValue: "Colégio Genoma Timóteo", required: true },
        { id: "gestor", type: "text", label: "Gestor responsável", required: true },
        { id: "dataSolicitacao", type: "date", label: "Data da solicitação", required: true },
        {
          id: "numeroSolicitacao",
          type: "text",
          label: "Nº da solicitação (uso interno)",
          help: "Opcional — normalmente preenchido pelo setor responsável.",
        },
      ],
    },
    {
      title: "1. Identificação da solicitação",
      fields: [
        {
          id: "tipo",
          type: "choice",
          label: "Tipo",
          options: ["Compra", "Serviço", "Manutenção", "Reforma", "Outro"],
          otherOption: "Outro",
          full: true,
        },
        { id: "objeto", type: "text", label: "O que será comprado ou realizado?", required: true, full: true },
        {
          id: "descricao",
          type: "textarea",
          label: "Descrição detalhada / Quantidade",
          help: "Uma linha do modelo por item — use Enter para separar.",
          rows: 5,
          full: true,
        },
      ],
    },
    {
      title: "2. Justificativa e finalidade",
      fields: [
        { id: "motivo", type: "textarea", label: "Motivo da solicitação", rows: 3, full: true },
        { id: "finalidade", type: "textarea", label: "Para que será utilizado / realizado?", rows: 3, full: true },
      ],
    },
    {
      title: "3. Valores e fornecedores",
      fields: [
        { id: "valorEstimado", type: "currency", label: "Valor estimado total" },
        { id: "qtdOrcamentos", type: "text", label: "Quantidade de orçamentos apresentados", placeholder: "Ex.: 3" },
        { id: "fornecedor", type: "textarea", label: "Fornecedor / Prestador indicado (se houver)", rows: 2, full: true },
        {
          id: "pagamento",
          type: "choice",
          label: "Forma de pagamento pretendida",
          options: ["À vista", "Parcelado", "Boleto", "Transferência", "Outro"],
          multiple: true,
          otherOption: "Outro",
          full: true,
        },
        { id: "orcamento", type: "choice", label: "Orçamento anexado", options: ["Sim", "Não", "Não se aplica"], full: true },
      ],
    },
    {
      title: "4. Solicitação",
      description: "A assinatura do gestor é feita à mão no documento impresso.",
      fields: [{ id: "dataAssinatura", type: "date", label: "Data da assinatura do solicitante" }],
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
        { id: "valorAutorizado", type: "currency", label: "Valor autorizado" },
        { id: "ressalvas", type: "textarea", label: "Ressalvas / Observações", rows: 2, full: true },
        { id: "dataFinanceiro", type: "date", label: "Data — Gestão Financeira" },
        { id: "dataMantenedor", type: "date", label: "Data — Mantenedor" },
      ],
    },
  ],
};

export default compra;
