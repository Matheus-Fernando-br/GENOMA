"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, api } from "@/lib/frequencia/api";
import type { TurmaAdmin } from "@/lib/frequencia/tipos";
import { useSessao } from "@/lib/frequencia/useSessao";
import AreaShell from "./AreaShell";
import Alunos from "./coord/Alunos";
import Conta from "./coord/Conta";
import DiasSemAula from "./coord/DiasSemAula";
import ImportarPdf from "./coord/ImportarPdf";
import PainelDia from "./coord/PainelDia";
import Professores from "./coord/Professores";
import { Aviso } from "./ui";

const SECOES = [
  ["painel", "Painel"],
  ["professores", "Professores"],
  ["alunos", "Alunos"],
  ["importar", "Importar PDF"],
  ["dias", "Dias sem aula"],
  ["conta", "Conta"],
] as const;

export default function CoordenacaoApp() {
  const { sessao, pronto, sair, expirou } = useSessao("coordenacao");
  const [turmas, setTurmas] = useState<TurmaAdmin[]>([]);
  const [versao, setVersao] = useState(0); // muda quando alunos/turmas mudam (ex.: importação aplicada)
  const [erro, setErro] = useState("");

  const onErro = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) return expirou();
      setErro(e instanceof Error ? e.message : "Algo deu errado.");
    },
    [expirou],
  );

  const carregarTurmas = useCallback(async () => {
    try {
      setTurmas(await api<TurmaAdmin[]>("/coord/turmas"));
    } catch (e) {
      onErro(e);
    }
  }, [onErro]);
  useEffect(() => {
    if (pronto) carregarTurmas();
  }, [pronto, carregarTurmas, versao]);

  const mudou = useCallback(() => setVersao((v) => v + 1), []);

  return (
    <AreaShell sessao={sessao} sair={sair} titulo="Coordenação" subtitulo="Acompanhe quem lançou a frequência hoje e gerencie professores, alunos e turmas." largura="max-w-6xl">
      <nav className="sticky top-[68px] z-20 -mx-4 mb-6 overflow-x-auto border-b border-neutral-200 bg-white/90 px-4 backdrop-blur sm:top-[75px] sm:mx-0 sm:rounded-xl sm:border" aria-label="Seções">
        <ul className="flex gap-1 py-1.5">
          {SECOES.map(([id, nome]) => (
            <li key={id}>
              <a href={`#${id}`} className="block rounded-lg px-3.5 py-2 text-sm font-semibold whitespace-nowrap text-neutral-600 hover:bg-genoma-50 hover:text-genoma-700">
                {nome}
              </a>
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
        <div className="space-y-12">
          <section id="painel" className="scroll-mt-32">
            <PainelDia onErro={onErro} />
          </section>

          <div className="space-y-2">
            <p className="text-xs font-bold tracking-widest text-neutral-400 uppercase">Configurações</p>
            <div className="h-px bg-neutral-200" />
          </div>

          <section id="professores" className="scroll-mt-32">
            <Professores turmas={turmas} onErro={onErro} />
          </section>
          <section id="alunos" className="scroll-mt-32">
            <Alunos turmas={turmas} versao={versao} onMudou={mudou} onErro={onErro} />
          </section>
          <section id="importar" className="scroll-mt-32">
            <ImportarPdf onAplicado={mudou} onErro={onErro} />
          </section>
          <section id="dias" className="scroll-mt-32">
            <DiasSemAula onErro={onErro} />
          </section>
          <section id="conta" className="scroll-mt-32">
            <Conta />
          </section>
        </div>
      )}
    </AreaShell>
  );
}
