"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/frequencia/api";
import { addDias, diaSemanaCurto, fmtData, hojeBR } from "@/lib/frequencia/datas";
import { rotuloTurma, type Divergencia, type TurmaAdmin } from "@/lib/frequencia/tipos";
import { ordenarTurmas } from "@/lib/frequencia/tipos";
import Icone from "../icones";
import { Aviso, Card, Spinner, Titulo, Vazio, campo } from "../ui";
import FichaAluno from "./FichaAluno";
import RegistrosDia from "./RegistrosDia";

/** Dias em que professores diferentes lançaram resultados diferentes para o mesmo aluno. */
export default function Divergencias({ turmas, onErro }: { turmas: TurmaAdmin[]; onErro: (e: unknown) => void }) {
  const hoje = hojeBR();
  const [de, setDe] = useState(addDias(hoje, -29));
  const [ate, setAte] = useState(hoje);
  const [turma, setTurma] = useState("");
  const [itens, setItens] = useState<Divergencia[] | null>(null);
  const [ficha, setFicha] = useState<{ id: string; nome: string } | null>(null);
  const ativas = ordenarTurmas(turmas.filter((t) => t.ativa));

  const carregar = useCallback(async () => {
    if (de > ate) return;
    setItens(null);
    try {
      const r = await api<{ itens: Divergencia[] }>(`/coord/divergencias?de=${de}&ate=${ate}${turma ? `&turma_id=${turma}` : ""}`);
      setItens(r.itens);
    } catch (e) {
      onErro(e);
      setItens([]);
    }
  }, [de, ate, turma, onErro]);
  useEffect(() => {
    carregar();
  }, [carregar]);

  const porDia = new Map<string, Divergencia[]>();
  for (const d of itens ?? []) porDia.set(d.data, [...(porDia.get(d.data) ?? []), d]);

  return (
    <Card className="p-4 sm:p-5">
      <Titulo icone="alerta">Divergências</Titulo>
      <p className="mt-1 text-sm text-neutral-600">
        Dias em que o mesmo aluno recebeu presença de um professor e falta de outro. O sistema só registra: você vê quem marcou o quê, a matéria e a hora, e interpreta (por exemplo, aluno que saiu mais cedo).
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">De</span>
          <input type="date" className={`${campo} campo-data`} value={de} max={ate} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => e.target.value && setDe(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Até</span>
          <input type="date" className={`${campo} campo-data`} value={ate} min={de} max={hoje} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => e.target.value && setAte(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Turma</span>
          <select className={campo} value={turma} onChange={(e) => setTurma(e.target.value)}>
            <option value="">Todas as turmas</option>
            {ativas.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
                {rotuloTurma({ nome: "", serie: t.serie, turno: t.turno })}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-5">
        {de > ate ? (
          <Aviso tipo="alerta">A data inicial precisa ser anterior à final.</Aviso>
        ) : itens === null ? (
          <Spinner texto="Procurando divergências…" />
        ) : itens.length === 0 ? (
          <Vazio>Nenhuma divergência no período. Todos os professores concordaram.</Vazio>
        ) : (
          <div className="space-y-5">
            <p className="text-sm text-neutral-600">
              <strong>{itens.length}</strong> ocorrência(s) em <strong>{porDia.size}</strong> dia(s).
            </p>
            {[...porDia.entries()].map(([data, lista]) => (
              <section key={data}>
                <h3 className="mb-2 flex items-center gap-2 text-xs font-bold tracking-widest text-genoma-700 uppercase">
                  <Icone nome="calendario" className="size-4" /> {diaSemanaCurto(data)} {fmtData(data)}
                </h3>
                <ul className="anim-lista space-y-2">
                  {lista.map((d) => (
                    <li key={d.aluno_id} className="rounded-xl border border-laranja-500/30 bg-laranja-50/40 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-neutral-900">
                          {d.aluno} <span className="text-xs font-normal text-neutral-500">· turma {d.turma ?? "—"}</span>
                        </p>
                        <button
                          type="button"
                          onClick={() => setFicha({ id: d.aluno_id, nome: d.aluno })}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-genoma-700 hover:bg-genoma-50"
                        >
                          <Icone nome="alunos" className="size-4" /> Ver ficha
                        </button>
                      </div>
                      <RegistrosDia registros={d.registros} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
      <FichaAluno alunoId={ficha?.id ?? null} nome={ficha?.nome ?? ""} onFechar={() => setFicha(null)} onErro={onErro} />
    </Card>
  );
}
