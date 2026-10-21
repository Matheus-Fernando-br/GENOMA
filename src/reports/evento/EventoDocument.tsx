"use client";

/*
 * Réplica do modelo "SOLICITAÇÃO E AUTORIZAÇÃO DE EVENTO" (.docx, 4 páginas, fonte Outfit).
 * Coordenadas em px de uma folha A4 a 96 dpi, medidas no documento original.
 */

import { BASELINE, outfit } from "@/lib/fonts";
import { dateParts, formatCurrency, formatDate, has, parseCurrency, str } from "@/lib/format";
import type { ReportData, ReportDocumentProps } from "@/reports/types";
import {
  CheckBox,
  DocRoot,
  Fill,
  HLine,
  Page,
  Para,
  Rect,
  RuledFill,
  Txt,
  VLine,
  useWrappedLines,
  LinesAt,
} from "@/components/document/primitives";

const GREEN = "#3D8B4D";
const ORANGE = "#BF7129";
const RULE = "#AEAEAE";
const TEXT = "#333333";
const L = 76; // margem esquerda
const R = 718; // margem direita
const CW = R - L;
const TOTAL_PAGES = 4;

const label = { size: 12.67, weight: 700, color: TEXT } as const;

function Header() {
  return (
    <>
      <img
        src="/brand/logo-horizontal.png"
        alt="Genoma Sistema de Ensino"
        style={{ position: "absolute", left: 75, top: 45, width: 170, height: 40.7 }}
      />
      <HLine x={L} y={113} w={CW} color={ORANGE} t={2.2} />
    </>
  );
}

function Footer({ page }: { page: number }) {
  const small = { fontSize: 10.67, color: "#8C8C8C" };
  const big = { fontSize: 13.33, color: "#3D3D3D" };
  return (
    <>
      <HLine x={L} y={1096} w={CW} color={GREEN} t={1.3} />
      <Txt x={0} y={1109} w={794} size={10.67} align="center">
        <span style={small}>Rede Genoma Sistema de Ensino  •  Documento interno de gestão  •  Página </span>
        <span style={big}>{page}</span>
        <span style={small}> de </span>
        <span style={big}>{TOTAL_PAGES}</span>
      </Txt>
    </>
  );
}

function SectionBar({ y, h = 30, children }: { y: number; h?: number; children: string }) {
  return (
    <>
      <Rect x={L} y={y} w={601} h={h} fill={GREEN} />
      <Txt x={88} y={y + 22} size={13.33} weight={700} color="#FFFFFF">
        {children}
      </Txt>
    </>
  );
}

/** Caixa + rótulo. `y` = linha de base do rótulo; `boxY` = topo da caixa. */
function Opt(p: {
  box: number;
  x: number;
  y: number;
  boxY: number;
  checked: boolean;
  children: string;
  boxSize?: number;
  size?: number;
}) {
  return (
    <>
      <CheckBox x={p.box} y={p.boxY} size={p.boxSize ?? 12.5} checked={p.checked} color={ORANGE} />
      <Txt x={p.x} y={p.y} size={p.size ?? 12.67} weight={700} color={TEXT}>
        {p.children}
      </Txt>
    </>
  );
}

const TIPOS: [string, number, number][] = [
  ["Pedagógico", 77, 91],
  ["Institucional", 166, 188],
  ["Comemorativo", 286, 307],
  ["Esportivo", 409, 430],
  ["Cultural", 501, 521],
  ["Outro", 583, 603],
];

const PUBLICOS: [string, number, number][] = [
  ["Alunos", 77, 97],
  ["Famílias", 155, 176],
  ["Colaboradores", 239, 260],
  ["Comunidade", 362, 383],
  ["Outro", 471, 492],
];

function lucro(data: ReportData): string {
  const informado = str(data, "lucro");
  if (informado) return formatCurrency(informado);
  const receita = parseCurrency(str(data, "receitaTotal"));
  const gasto = parseCurrency(str(data, "valorGasto"));
  if (receita === null || gasto === null) return "";
  return formatCurrency(String(receita - gasto).replace(".", ","));
}

const money = (data: ReportData, id: string) => {
  const v = str(data, id);
  return v ? formatCurrency(v) : "";
};

export default function EventoDocument({ data }: ReportDocumentProps) {
  return (
    <DocRoot fontFamily={outfit.style.fontFamily} baseline={BASELINE.outfit}>
      <EventoPages data={data} />
    </DocRoot>
  );
}

function EventoPages({ data }: { data: ReportData }) {
  // "Objetivo" ocupa traços nas páginas 1 e 2, por isso é quebrado uma única vez aqui.
  const objetivoRules1 = [1031, 1092];
  const objetivoRules2 = [151];
  const objetivo = useWrappedLines("objetivo", str(data, "objetivo"), CW, objetivoRules1.length + objetivoRules2.length);
  const decisao = str(data, "decisao");
  const [dd, mm, yyyy] = dateParts(str(data, "dataAutorizacao"));

  return (
    <>
      {/* ============================== PÁGINA 1 ============================== */}
      <Page>
        <Header />
        <Txt x={0} y={144} w={794} align="center" size={21.33} weight={700} color={GREEN}>
          SOLICITAÇÃO E AUTORIZAÇÃO DE EVENTO
        </Txt>
        <Txt x={0} y={164.5} w={794} align="center" size={14.67} weight={700} color={ORANGE}>
          Formulário Padrão — Rede Genoma
        </Txt>

        {/* quadro de identificação */}
        <Rect x={L} y={167} w={603} h={91} border="1px solid #CDCDCD" />
        <HLine x={L} y={211} w={603} color="#CDCDCD" />
        <VLine x={376} y={167} h={91} color="#CDCDCD" />
        <Txt x={88} y={181} size={11.33} weight={700} color={GREEN}>SEDE / UNIDADE</Txt>
        <Txt x={389} y={181} size={11.33} weight={700} color={GREEN}>GESTOR RESPONSÁVEL</Txt>
        <Txt x={88} y={225} size={11.33} weight={700} color={GREEN}>DATA DA SOLICITAÇÃO</Txt>
        <Txt x={389} y={225} size={11.33} weight={700} color={GREEN}>DATA PREVISTA DO EVENTO</Txt>
        <HLine x={86} y={199} w={268} color="#D7D7D7" t={1.3} />
        <HLine x={387} y={199} w={268} color="#D7D7D7" t={1.3} />
        <HLine x={86} y={244} w={268} color="#D7D7D7" t={1.3} />
        <HLine x={387} y={244} w={268} color="#D7D7D7" t={1.3} />
        <Fill id="sede" x={88} y={195} w={264} value={str(data, "sede")} />
        <Fill id="gestor" x={389} y={195} w={264} value={str(data, "gestor")} />
        <Fill id="dataSolicitacao" x={88} y={240} w={264} value={formatDate(str(data, "dataSolicitacao"))} />
        <Fill id="dataEvento" x={389} y={240} w={264} value={formatDate(str(data, "dataEvento"))} />

        <SectionBar y={289}>1. DADOS DO EVENTO</SectionBar>

        <Txt x={L} y={342} {...label}>Nome do evento</Txt>
        <HLine x={L} y={370} w={CW} color={RULE} />
        <Fill id="nomeEvento" x={L} y={364} w={CW} value={str(data, "nomeEvento")} />

        <Txt x={L} y={395} {...label}>Tipo de evento</Txt>
        {TIPOS.map(([name, box, x]) => (
          <Opt key={name} box={box} x={x} y={417} boxY={403} checked={has(data, "tipoEvento", name)}>
            {name === "Outro" ? "Outro:" : name}
          </Opt>
        ))}
        <HLine x={650} y={417} w={108} color="#8a8a8a" t={0.8} />
        <Fill id="tipoEventoOutro" x={652} y={414} w={104} size={11.5} value={has(data, "tipoEvento", "Outro") ? str(data, "tipoEventoOutro") : ""} />

        <Txt x={L} y={445} {...label}>Público-alvo</Txt>
        {PUBLICOS.map(([name, box, x]) => (
          <Opt key={name} box={box} x={x} y={468} boxY={453} checked={has(data, "publicoAlvo", name)}>
            {name === "Outro" ? "Outro:" : name}
          </Opt>
        ))}
        <HLine x={531} y={467} w={108} color="#8a8a8a" t={0.8} />
        <Fill id="publicoAlvoOutro" x={535} y={464} w={102} size={11.5} value={has(data, "publicoAlvo", "Outro") ? str(data, "publicoAlvoOutro") : ""} />

        <Txt x={L} y={495} {...label}>Local de realização</Txt>
        <HLine x={L} y={523} w={CW} color={RULE} />
        <Fill id="local" x={L} y={517} w={CW} value={str(data, "local")} />

        <Txt x={L} y={578} {...label}>Horário previsto</Txt>
        <HLine x={L} y={610} w={CW} color={RULE} />
        <Fill id="horario" x={L} y={604} w={CW} value={str(data, "horario")} />

        <Txt x={L} y={635} {...label}>Quantidade estimada de participante</Txt>
        <HLine x={L} y={669} w={CW} color={RULE} />
        <Fill id="participantes" x={L} y={663} w={CW} value={str(data, "participantes")} />

        <SectionBar y={723} h={29}>2. JUSTIFICATIVA, OBJETIVO E PROGRAMAÇÃO</SectionBar>

        <Txt x={L} y={775} {...label}>Motivo / Justificativa do evento</Txt>
        {[806, 835, 864, 894, 955].map((y) => (
          <HLine key={y} x={L} y={y} w={CW} color={RULE} />
        ))}
        <RuledFill id="motivo" x={L} w={CW} rules={[806, 835, 864, 894, 955]} value={str(data, "motivo")} />

        <Txt x={L} y={982} {...label}>Objetivo / Resultado esperado</Txt>
        {objetivoRules1.map((y) => (
          <HLine key={y} x={L} y={y} w={CW} color={RULE} />
        ))}
        <LinesAt x={L} w={CW} lines={objetivo.slice(0, 2)} rules={objetivoRules1} />

        <Footer page={1} />
      </Page>

      {/* ============================== PÁGINA 2 ============================== */}
      <Page>
        <Header />
        <HLine x={L} y={151} w={CW} color={RULE} />
        <HLine x={L} y={167} w={CW} color={RULE} />
        <LinesAt x={L} w={CW} lines={objetivo.slice(2)} rules={objetivoRules2} />

        <Txt x={L} y={225.5} {...label}>Descrição do evento e programação prevista</Txt>
        {[273, 303, 332, 362].map((y) => (
          <HLine key={y} x={L} y={y} w={CW} color={RULE} />
        ))}
        <RuledFill id="descricao" x={L} w={CW} rules={[273, 303, 332, 362]} value={str(data, "descricao")} />

        <SectionBar y={422}>3. ESTRUTURA, CUSTOS E FORNECEDORES</SectionBar>

        <Txt x={L} y={475} {...label}>Estrutura, materiais, serviços e demais necessidades para realização</Txt>
        {[509, 573, 638, 703, 768, 832, 897, 962].map((y) => (
          <HLine key={y} x={L} y={y} w={CW} color={RULE} />
        ))}
        <RuledFill
          id="estrutura"
          x={L}
          w={CW}
          rules={[509, 573, 638, 703, 768, 832, 897, 962]}
          value={str(data, "estrutura")}
        />

        <Txt x={L} y={1053} {...label}>VALORES PAGOS:</Txt>
        <HLine x={182} y={1055} w={400} color={RULE} />
        <Fill id="valoresPagos" x={186} y={1052} w={392} value={money(data, "valoresPagos")} />
        <Txt x={L} y={1085} {...label}>VALORES RESTANTES:</Txt>
        <HLine x={212} y={1085} w={400} color={RULE} />
        <Fill id="valoresRestantes" x={216} y={1082} w={392} value={money(data, "valoresRestantes")} />
        <HLine x={L} y={1091} w={CW} color={RULE} />

        <Footer page={2} />
      </Page>

      {/* ============================== PÁGINA 3 ============================== */}
      <Page>
        <Header />
        <Txt x={L} y={147} {...label}>VALOR TOTAL:</Txt>
        <Fill id="valorTotal" x={176} y={147} w={R - 176} value={money(data, "valorTotal")} />
        <Txt x={L} y={179} {...label}>RECEITA TOTAL:</Txt>
        <Fill id="receitaTotal" x={186} y={179} w={R - 186} value={money(data, "receitaTotal")} />
        <Txt x={L} y={211} {...label}>VALOR GASTO:</Txt>
        <Fill id="valorGasto" x={178} y={211} w={R - 178} value={money(data, "valorGasto")} />
        <Txt x={L} y={243} {...label}>LUCRO:</Txt>
        <Fill id="lucro" x={130} y={243} w={R - 130} value={lucro(data)} />

        <Txt x={L} y={275.5} {...label}>Fornecedores / Prestadores previstos (se houver)</Txt>
        <HLine x={L} y={313} w={CW} color="#AFAFAF" />
        <RuledFill id="fornecedores" x={L} w={CW} rules={[313]} value={str(data, "fornecedores")} />

        <Txt x={L} y={341} {...label}>Valor estimado total do evento</Txt>
        <HLine x={L} y={372} w={CW} color={RULE} />
        <Fill id="valorEstimado" x={L} y={366} w={CW} value={money(data, "valorEstimado")} />

        <Txt x={L} y={426} {...label}>Orçamentos / documentos anexados</Txt>
        {(
          [
            ["Sim", 77, 98],
            ["Não", 134, 155],
            ["Não se aplica", 193, 214],
          ] as const
        ).map(([name, box, x]) => (
          <Opt key={name} box={box} x={x} y={449} boxY={434} checked={has(data, "orcamentos", name)}>
            {name}
          </Opt>
        ))}

        <SectionBar y={522} h={29}>4. SOLICITAÇÃO</SectionBar>
        <Para x={L} y={576} w={CW} lh={16} size={12} align="justify" color={TEXT}>
          Declaro que as informações acima são verdadeiras e que o evento somente será divulgado, contratado ou
          realizado após a autorização formal registrada neste documento.
        </Para>
        <Txt x={L} y={629.5} size={11.33} color={TEXT}>
          Gestor da Unidade — Solicitante
        </Txt>

        <SectionBar y={665}>5. AUTORIZAÇÃO</SectionBar>
        <Rect x={65} y={707} w={4} h={48} fill={ORANGE} />
        <Para x={87} y={720} w={R - 87} lh={16} size={12} align="justify" color={TEXT}>
          Nenhum evento que envolva despesas, contratação de fornecedores, utilização de estrutura externa ou
          compromissos financeiros em nome da Rede Genoma deverá ser confirmado, divulgado ou realizado antes da
          análise e autorização desta solicitação.
        </Para>

        <Opt box={143} x={166} y={810} boxY={793} boxSize={15} checked={decisao === "Autorizado"}>
          AUTORIZADO
        </Opt>
        <Opt box={275} x={298} y={810} boxY={793} boxSize={15} checked={decisao === "Autorizado com ressalvas"}>
          AUTORIZADO COM RESSALVAS
        </Opt>
        <Opt box={513} x={537} y={810} boxY={793} boxSize={15} checked={decisao === "Não autorizado"}>
          NÃO AUTORIZADO
        </Opt>

        <Txt x={L} y={895} {...label}>Ressalvas / Observações</Txt>
        {[927, 990, 1022, 1054].map((y) => (
          <HLine key={y} x={L} y={y} w={CW} color={RULE} />
        ))}
        <HLine x={L} y={1087} w={CW} color="#AFAFAF" />
        <RuledFill id="ressalvas" x={L} w={CW} rules={[927, 990, 1022, 1054, 1087]} value={str(data, "ressalvas")} />

        <Footer page={3} />
      </Page>

      {/* ============================== PÁGINA 4 ============================== */}
      <Page>
        <Header />
        <Txt x={L} y={182} {...label}>Data da autorização:</Txt>
        <Txt x={220} y={182} {...label}>/</Txt>
        <Txt x={268} y={182} {...label}>/</Txt>
        <Fill id="dataAutorizacao:dia" x={202} y={182} w={18} align="center" value={dd} />
        <Fill id="dataAutorizacao:mes" x={226} y={182} w={42} align="center" value={mm} />
        <Fill id="dataAutorizacao:ano" x={274} y={182} w={40} value={yyyy} />

        {(
          [
            [256, 276.5, 293.5, "Rodrigo G. Ferreira Campos", "Diretor de Eventos — Rede Genoma"],
            [367, 382.5, 400, "Valquélia Fernandes", "Gestora Financeira — Rede Genoma"],
            [475, 490, 507.5, "Nilson Cunha", "Mantenedor — Rede Genoma"],
          ] as const
        ).map(([y, nameY, roleY, name, role]) => (
          <div key={name}>
            <HLine x={197} y={y} w={400} color={RULE} />
            <Txt x={0} y={nameY} w={794} align="center" size={13.33} weight={700} color={GREEN}>
              {name}
            </Txt>
            <Txt x={0} y={roleY} w={794} align="center" size={11.33} color={TEXT}>
              {role}
            </Txt>
          </div>
        ))}

        <Footer page={4} />
      </Page>
    </>
  );
}
