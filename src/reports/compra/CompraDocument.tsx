"use client";

/*
 * Réplica do modelo "SOLICITAÇÃO DE COMPRA, SERVIÇO OU REFORMA" (.docx, 2 páginas, fonte Calibri).
 * Coordenadas em px de uma folha A4 a 96 dpi, medidas no documento original.
 */

import { BASELINE, carlito } from "@/lib/fonts";
import { formatCurrency, formatCurrencyPlain, formatDate, has, str } from "@/lib/format";
import type { ReportData, ReportDocumentProps } from "@/reports/types";
import {
  CheckBox,
  DocRoot,
  Fill,
  HLine,
  Page,
  Rect,
  RuledFill,
  Txt,
  VLine,
} from "@/components/document/primitives";

const GREEN = "#3C8A4C";
const ORANGE = "#BE7028";
const RULE = "#AEAEAE";
const TEXT = "#333333";
const BODY = "#434343";
const MUTED = "#545454";
const L = 76;
const R = 718;
const CW = R - L;
const TOTAL_PAGES = 2;
const FILL = 13.33;

const label = { size: 13.33, weight: 700, color: TEXT } as const;
const tracked = { ls: 1.07, ws: 1.6 } as const;

function Header() {
  return (
    <>
      <img
        src="/brand/logo-horizontal.png"
        alt="Genoma Sistema de Ensino"
        style={{ position: "absolute", left: 75, top: 45, width: 168, height: 40.2 }}
      />
      <HLine x={L} y={111.5} w={CW} color={ORANGE} t={2} />
    </>
  );
}

function Footer({ page }: { page: number }) {
  const small = { fontSize: 10, color: "#898989" };
  const big = { fontSize: 13.33, color: TEXT };
  return (
    <Txt x={0} y={1090} w={794} size={10} ws={1} align="center">
      <span style={small}>Rede Genoma Sistema de Ensino • Documento interno de gestão • Página </span>
      <span style={big}>{page}</span>
      <span style={small}> de </span>
      <span style={big}>{TOTAL_PAGES}</span>
    </Txt>
  );
}

function SectionBar({ y, children }: { y: number; children: string }) {
  return (
    <>
      <Rect x={L} y={y} w={601} h={29} fill={GREEN} />
      <Txt x={88} y={y + 21} size={14} weight={700} color="#FFFFFF" ls={0.9} ws={1.6}>
        {children}
      </Txt>
    </>
  );
}

function Opt(p: {
  box: number;
  x: number;
  y: number;
  checked: boolean;
  children: string;
  boxY?: number;
  bold?: boolean;
  size?: number;
}) {
  const size = p.size ?? 13.33;
  return (
    <>
      <CheckBox x={p.box} y={p.boxY ?? p.y - 11.5} size={10} checked={p.checked} color={ORANGE} />
      <Txt x={p.x} y={p.y} size={size} weight={p.bold ? 700 : 400} color={TEXT}>
        {p.children}
      </Txt>
    </>
  );
}

/** "Data: ____/____/______" centralizado nas assinaturas. */
function DateLine({ y, value }: { y: number; value?: string }) {
  const [d, m, a] = value ? formatDate(value).split("/") : ["", "", ""];
  const s = { size: 11.33, color: MUTED } as const;
  const u = y - 1;
  return (
    <>
      <Txt x={339} y={y} {...s}>Data:</Txt>
      <HLine x={366} y={u} w={22} color="#535353" t={0.8} />
      <Txt x={389} y={y} {...s}>/</Txt>
      <HLine x={393} y={u} w={23} color="#535353" t={0.8} />
      <Txt x={416} y={y} {...s}>/</Txt>
      <HLine x={420} y={u} w={36} color="#535353" t={0.8} />
      {value && (
        <>
          <Txt x={366} y={y - 1} w={22} align="center" size={11.33} color="#1a1a1a">{d}</Txt>
          <Txt x={393} y={y - 1} w={23} align="center" size={11.33} color="#1a1a1a">{m}</Txt>
          <Txt x={420} y={y - 1} w={36} align="center" size={11.33} color="#1a1a1a">{a}</Txt>
        </>
      )}
    </>
  );
}

function Signature({ y, name, role, date }: { y: number; name?: string; role: string; date?: string }) {
  return (
    <>
      <HLine x={182} y={y} w={429} color="#898989" />
      {name && (
        <Txt x={0} y={y + 17.5} w={794} align="center" size={14} weight={700} color={GREEN}>
          {name}
        </Txt>
      )}
      <Txt x={0} y={y + (name ? 32 : 31)} w={794} align="center" size={11.33} color={MUTED}>
        {role}
      </Txt>
      <DateLine y={y + (name ? 47 : 46)} value={date} />
    </>
  );
}

const TIPOS: [string, number, number][] = [
  ["Compra", 77, 97],
  ["Serviço", 153, 170],
  ["Manutenção", 225, 243],
  ["Reforma", 327, 345],
  ["Outro", 407, 424],
];

const PAGAMENTOS: [string, number, number][] = [
  ["À vista", 77, 94],
  ["Parcelado", 146, 164],
  ["Boleto", 241, 259],
  ["Transferência", 301, 318],
  ["Outro", 408, 425],
];

export default function CompraDocument({ data }: ReportDocumentProps) {
  return (
    <DocRoot fontFamily={`Calibri, ${carlito.style.fontFamily}`} baseline={BASELINE.carlito}>
      <CompraPages data={data} />
    </DocRoot>
  );
}

function CompraPages({ data }: { data: ReportData }) {
  const decisao = str(data, "decisao");
  const valorAutorizado = str(data, "valorAutorizado");

  return (
    <>
      {/* ============================== PÁGINA 1 ============================== */}
      <Page>
        <Header />
        <Txt x={0} y={140} w={794} align="center" size={18.67} weight={700} color={GREEN} {...tracked}>
          SOLICITAÇÃO DE COMPRA, SERVIÇO OU REFORMA
        </Txt>
        <Txt x={0} y={160} w={794} align="center" size={12.67} weight={700} color={ORANGE}>
          Formulário Padrão — Rede Genoma
        </Txt>

        {/* quadro de identificação */}
        <Rect x={L} y={179} w={604} h={89} border="1px solid #C8C8C8" />
        <HLine x={L} y={223} w={604} color="#C8C8C8" />
        <VLine x={376} y={179} h={89} color="#C8C8C8" />
        <Txt x={87} y={197} size={12} weight={700} color={GREEN}>SEDE / UNIDADE</Txt>
        <Txt x={387} y={197} size={12} weight={700} color={GREEN}>GESTOR RESPONSÁVEL</Txt>
        <Txt x={87} y={241} size={12} weight={700} color={GREEN}>DATA DA SOLICITAÇÃO</Txt>
        <Txt x={388} y={241} size={12} weight={700} color={GREEN}>Nº DA SOLICITAÇÃO (uso interno)</Txt>
        <HLine x={86} y={215} w={259} color="#7E7E7E" t={0.8} />
        <HLine x={387} y={215} w={259} color="#7E7E7E" t={0.8} />
        <HLine x={86} y={259} w={259} color="#7E7E7E" t={0.8} />
        <HLine x={387} y={259} w={259} color="#7E7E7E" t={0.8} />
        <Fill id="sede" x={88} y={212} w={256} size={FILL} value={str(data, "sede")} />
        <Fill id="gestor" x={389} y={212} w={256} size={FILL} value={str(data, "gestor")} />
        <Fill id="dataSolicitacao" x={88} y={256} w={256} size={FILL} value={formatDate(str(data, "dataSolicitacao"))} />
        <Fill id="numeroSolicitacao" x={389} y={256} w={256} size={FILL} value={str(data, "numeroSolicitacao")} />

        <SectionBar y={300.5}>1 . IDENTIFICAÇÃO DA SOLICITAÇÃO</SectionBar>

        <Txt x={L} y={353} {...label}>Tipo</Txt>
        {TIPOS.map(([name, box, x]) => (
          <Opt key={name} box={box} x={x} y={374} checked={has(data, "tipo", name)}>
            {name === "Outro" ? "Outro:" : name}
          </Opt>
        ))}
        <HLine x={462} y={374} w={149} color="#323232" t={0.8} />
        <Fill id="tipoOutro" x={464} y={371} w={146} size={12} value={has(data, "tipo", "Outro") ? str(data, "tipoOutro") : ""} />

        <Txt x={L} y={400} {...label}>O que será comprado ou realizado?</Txt>
        <HLine x={L} y={432} w={CW} color={RULE} />
        <Fill id="objeto" x={L} y={426} w={CW} size={FILL} value={str(data, "objeto")} />

        <Txt x={L} y={456} {...label}>Descrição detalhada /Quantidade</Txt>
        {[487, 517, 578, 608, 637, 667, 697].map((y) => (
          <HLine key={y} x={L} y={y} w={CW} color={RULE} />
        ))}
        <RuledFill
          id="descricao"
          x={L}
          w={CW}
          size={FILL}
          rules={[487, 517, 578, 608, 637, 667, 697]}
          value={str(data, "descricao")}
        />

        <SectionBar y={715.5}>2 . JUSTIFICATIVA E FINALIDADE</SectionBar>

        <Txt x={L} y={784} {...label}>Motivo da solicitação</Txt>
        {[814, 869, 894, 921].map((y) => (
          <HLine key={y} x={L} y={y} w={CW} color={RULE} />
        ))}
        <RuledFill id="motivo" x={L} w={CW} size={FILL} rules={[814, 869, 894, 921]} value={str(data, "motivo")} />

        <Txt x={L} y={937} {...label}>Para que será utilizado / realizado?</Txt>
        {[967, 993, 1019, 1046].map((y) => (
          <HLine key={y} x={L} y={y} w={CW} color={RULE} />
        ))}
        <RuledFill
          id="finalidade"
          x={L}
          w={CW}
          size={FILL}
          rules={[967, 993, 1019, 1046]}
          value={str(data, "finalidade")}
        />

        <Footer page={1} />
      </Page>

      {/* ============================== PÁGINA 2 ============================== */}
      <Page>
        <Header />
        <SectionBar y={141.5}>3 . VALORES E FORNECEDORES</SectionBar>

        <Txt x={L} y={193} {...label}>Valor estimado total</Txt>
        <HLine x={L} y={225} w={CW} color={RULE} />
        <Fill
          id="valorEstimado"
          x={L}
          y={219}
          w={CW}
          size={FILL}
          value={str(data, "valorEstimado") ? formatCurrency(str(data, "valorEstimado")) : ""}
        />

        <Txt x={L} y={250} {...label}>Fornecedor / Prestador indicado (se houver)</Txt>
        {[279, 305].map((y) => (
          <HLine key={y} x={L} y={y} w={CW} color={RULE} />
        ))}
        <RuledFill id="fornecedor" x={L} w={CW} size={FILL} rules={[279, 305]} value={str(data, "fornecedor")} />

        <Txt x={L} y={359} {...label}>Forma de pagamento pretendida</Txt>
        {PAGAMENTOS.map(([name, box, x]) => (
          <Opt key={name} box={box} x={x} y={379} checked={has(data, "pagamento", name)}>
            {name === "Outro" ? "Outro:" : name}
          </Opt>
        ))}
        <HLine x={464} y={380} w={148} color="#323232" t={0.8} />
        <Fill id="pagamentoOutro" x={466} y={377} w={145} size={12} value={has(data, "pagamento", "Outro") ? str(data, "pagamentoOutro") : ""} />

        <Txt x={L} y={406} {...label}>Orçamento anexado</Txt>
        {(
          [
            ["Sim", 77, 94],
            ["Não", 130, 148],
            ["Não se aplica", 185, 202],
          ] as const
        ).map(([name, box, x]) => (
          <Opt key={name} box={box} x={x} y={426} checked={has(data, "orcamento", name)}>
            {name}
          </Opt>
        ))}

        <Txt x={L} y={450} size={13.33} color={MUTED}>Quantidade de orçamentos apresentados:</Txt>
        <HLine x={307} y={451} w={68} color="#535353" t={0.8} />
        <Fill id="qtdOrcamentos" x={309} y={449} w={64} size={12} align="center" value={str(data, "qtdOrcamentos")} />

        <SectionBar y={488.5}>4 . SOLICITAÇÃO</SectionBar>
        <Txt x={L} y={544} size={12.67} color={BODY}>
          Declaro que as informações acima são verdadeiras e que a compra, serviço, manutenção ou reforma somente será contratada
        </Txt>
        <Txt x={L} y={560} size={12.67} color={BODY}>
          ou executada após a autorização formal registrada neste documento.
        </Txt>

        <Signature y={601} role="Gestor da Unidade — Solicitante" date={str(data, "dataAssinatura")} />

        <SectionBar y={676.5}>5 . AUTORIZAÇÃO</SectionBar>
        <Rect x={69} y={719} w={4} h={31} fill={ORANGE} />
        <Txt x={87} y={731} w={627} size={12.67} color={BODY}>
          <span style={{ display: "block", textAlign: "justify", textAlignLast: "justify" }}>
            Nenhuma compra, serviço, manutenção ou reforma poderá ser contratada, iniciada ou executada antes da análise e
          </span>
        </Txt>
        <Txt x={87} y={747} size={12.67} color={BODY}>
          autorização desta solicitação.
        </Txt>

        {(
          [
            ["Autorizado", "AUTORIZADO", 159, 177],
            ["Autorizado com ressalvas", "AUTORIZADO COM RESSALVAS", 283, 301],
            ["Não autorizado", "NÃO AUTORIZADO", 508, 528],
          ] as const
        ).map(([value, text, box, x]) => (
          <Opt key={value} box={box} x={x} y={775} boxY={762} bold size={14} checked={decisao === value}>
            {text}
          </Opt>
        ))}

        <Txt x={L} y={800} size={13.33} weight={700} color={TEXT}>Valor autorizado: R$</Txt>
        <HLine x={192} y={800} w={202} color="#323232" t={0.8} />
        <Fill
          id="valorAutorizado"
          x={195}
          y={797}
          w={196}
          size={FILL}
          value={valorAutorizado ? formatCurrencyPlain(valorAutorizado) : ""}
        />

        <Txt x={L} y={826} {...label}>Ressalvas / Observações</Txt>
        {[858, 890].map((y) => (
          <HLine key={y} x={L} y={y} w={CW} color={RULE} />
        ))}
        <RuledFill id="ressalvas" x={L} w={CW} size={FILL} rules={[858, 890]} value={str(data, "ressalvas")} />

        <Signature
          y={932}
          name="Valquélia Fernandes"
          role="Gestão Financeira — Rede Genoma"
          date={str(data, "dataFinanceiro")}
        />
        <Signature y={1020} name="Nilson Cunha" role="Mantenedor — Rede Genoma" date={str(data, "dataMantenedor")} />

        <Footer page={2} />
      </Page>
    </>
  );
}
