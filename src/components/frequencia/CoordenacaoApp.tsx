"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ApiError, api } from "@/lib/frequencia/api";
import { ordenarTurmas, type TurmaAdmin } from "@/lib/frequencia/tipos";
import { useSessao } from "@/lib/frequencia/useSessao";
import AreaShell from "./AreaShell";
import AgirComo, { type PreAgir } from "./coord/AgirComo";
import Alunos from "./coord/Alunos";
import Conta from "./coord/Conta";
import ImportarPdf from "./coord/ImportarPdf";
import PainelDia from "./coord/PainelDia";
import Professores from "./coord/Professores";
import Divergencias from "./coord/Divergencias";
import Relatorios from "./coord/Relatorios";
import Icone from "./icones";
import { Aviso } from "./ui";

const ABAS = [
  ["painel", "Painel", "painel"],
  ["relatorios", "Relatórios", "relatorio"],
  ["agir", "Agir como", "agir"],
  ["professores", "Professores", "usuarios"],
  ["alunos", "Alunos", "alunos"],
  ["divergencias", "Divergências", "alerta"],
  ["importar", "Importar PDF", "importar"],
  ["conta", "Conta", "chave"],
] as const;
type Aba = (typeof ABAS)[number][0];
const ids = ABAS.map(([id]) => id as string);

export default function CoordenacaoApp() {
  const { sessao, pronto, sair, expirou } = useSessao("coordenacao");
  const [turmas, setTurmas] = useState<TurmaAdmin[]>([]);
  const [versao, setVersao] = useState(0); // muda quando alunos/turmas mudam (ex.: importação aplicada)
  const [erro, setErro] = useState("");
  const [aba, setAba] = useState<Aba>("painel");
  const [dir, setDir] = useState<1 | -1>(1);
  const [pre, setPre] = useState<PreAgir | undefined>();
  const [dataRel, setDataRel] = useState<string | undefined>();

  const onErro = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) return expirou();
      setErro(e instanceof Error ? e.message : "Algo deu errado.");
    },
    [expirou],
  );

  const carregarTurmas = useCallback(async () => {
    try {
      setTurmas(ordenarTurmas(await api<TurmaAdmin[]>("/coord/turmas")));
    } catch (e) {
      onErro(e);
    }
  }, [onErro]);
  useEffect(() => {
    if (pronto) carregarTurmas();
  }, [pronto, carregarTurmas, versao]);

  const mudou = useCallback(() => setVersao((v) => v + 1), []);

  // lembra a aba pelo endereço (#professores), então atualizar a página não perde o lugar
  useEffect(() => {
    const h = window.location.hash.slice(1);
    if (ids.includes(h)) setAba(h as Aba);
  }, []);

  const ir = useCallback(
    (nova: Aba) => {
      setErro("");
      setDir(ids.indexOf(nova) >= ids.indexOf(aba) ? 1 : -1);
      setAba(nova);
      window.history.replaceState(null, "", `#${nova}`);
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [aba],
  );

  // indicador deslizante da aba atual
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [barra, setBarra] = useState({ left: 0, width: 0 });
  useLayoutEffect(() => {
    const el = refs.current[aba];
    if (el) {
      const li = el.parentElement as HTMLElement;
      setBarra({ left: li.offsetLeft, width: li.offsetWidth });
      el.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    }
  }, [aba, pronto]);

  const agirPor = useCallback(
    (p: { professorId: string; turmaId?: string; data: string }) => {
      setPre(p);
      ir("agir");
    },
    [ir],
  );

  return (
    <AreaShell sessao={sessao} sair={sair} titulo="Coordenação" subtitulo="Acompanhe a frequência, veja o que cada professor lançou e gere relatórios do dia ou da semana.">
      <nav className="sticky top-[68px] z-20 -mx-4 mb-6 overflow-x-auto border-b border-neutral-200 bg-white/90 px-4 backdrop-blur sm:top-[75px] sm:mx-0 sm:rounded-xl sm:border" aria-label="Seções">
        <ul className="relative flex gap-1 py-1.5">
          <span
            aria-hidden
            className="absolute top-1.5 bottom-1.5 rounded-lg bg-genoma-50 ring-1 ring-genoma-500/25 transition-all duration-300 ease-out"
            style={{ left: barra.left, width: barra.width }}
          />
          {ABAS.map(([id, nome, icone]) => (
            <li key={id} className="relative">
              <button
                type="button"
                ref={(el) => {
                  refs.current[id] = el;
                }}
                onClick={() => ir(id)}
                aria-current={aba === id ? "page" : undefined}
                className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold whitespace-nowrap lg:px-3.5 transition-colors ${aba === id ? "text-genoma-700" : "text-neutral-600 hover:text-genoma-700"}`}
              >
                <Icone nome={icone} className="size-4 shrink-0" />
                {nome}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {erro && (
        <div className="mb-5">
          <Aviso tipo="erro">{erro}</Aviso>
        </div>
      )}

      {pronto && (
        <div key={aba} className={dir > 0 ? "anim-direita" : "anim-esquerda"}>
          {aba === "painel" && (
            <PainelDia
              onErro={onErro}
              onAgir={agirPor}
              onRelatorios={(d) => {
                setDataRel(d);
                ir("relatorios");
              }}
            />
          )}
          {aba === "relatorios" && <Relatorios turmas={turmas} dataInicial={dataRel} />}
          {aba === "agir" && <AgirComo turmas={turmas} pre={pre} onErro={onErro} />}
          {aba === "professores" && <Professores turmas={turmas} onErro={onErro} />}
          {aba === "alunos" && <Alunos turmas={turmas} versao={versao} onMudou={mudou} onErro={onErro} />}
          {aba === "divergencias" && <Divergencias turmas={turmas} onErro={onErro} />}
          {aba === "importar" && <ImportarPdf onAplicado={mudou} onErro={onErro} />}
          {aba === "conta" && <Conta />}
        </div>
      )}
    </AreaShell>
  );
}
