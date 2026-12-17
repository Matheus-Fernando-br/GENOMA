"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/frequencia/api";
import { diaSemana, fmtData, fmtHora } from "@/lib/frequencia/datas";
import type { FichaChamada } from "@/lib/frequencia/tipos";
import { Aviso, Botao, Modal, Selo, Spinner } from "../ui";

export interface Alvo {
  professorId: string;
  professor: string;
  turmaId: string;
  turma: string;
  data: string;
}

/** Mostra, só para leitura, o que o professor lançou: quem faltou, quem foi justificado e quem estava presente. */
export default function VerChamada({ alvo, onFechar, onAgir, onErro }: { alvo: Alvo | null; onFechar: () => void; onAgir: (a: Alvo) => void; onErro: (e: unknown) => void }) {
  const [f, setF] = useState<FichaChamada | null>(null);
  const [mostrarPresentes, setMostrarPresentes] = useState(false);

  useEffect(() => {
    setF(null);
    setMostrarPresentes(false);
    if (!alvo) return;
    let vivo = true;
    api<FichaChamada>(`/chamadas?turma_id=${alvo.turmaId}&data=${alvo.data}&professor_id=${alvo.professorId}`)
      .then((x) => vivo && setF(x))
      .catch((e) => vivo && onErro(e));
    return () => {
      vivo = false;
    };
  }, [alvo, onErro]);

  const faltas = f?.alunos.filter((a) => a.status === "F") ?? [];
  const justificadas = f?.alunos.filter((a) => a.status === "J") ?? [];
  const presentes = f?.alunos.filter((a) => a.status === "P") ?? [];

  return (
    <Modal aberto={Boolean(alvo)} onFechar={onFechar} titulo={alvo ? `Turma ${alvo.turma} · ${alvo.professor}` : ""}>
      <div className="space-y-4 p-5">
        {alvo && (
          <p className="text-sm text-neutral-500 capitalize">
            {diaSemana(alvo.data)}, {fmtData(alvo.data)}
          </p>
        )}
        {!f ? (
          <Spinner texto="Carregando o lançamento…" />
        ) : !f.lancada ? (
          <>
            <Aviso tipo="alerta">
              <strong>{alvo?.professor}</strong> ainda não lançou a frequência desta turma neste dia.
            </Aviso>
            {alvo && (
              <Botao variante="laranja" onClick={() => onAgir(alvo)}>
                Lançar no lugar dele
              </Botao>
            )}
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Selo cor="ok">{presentes.length} presentes</Selo>
              <Selo cor="erro">{faltas.length} faltas</Selo>
              <Selo cor="alerta">{justificadas.length} justificadas</Selo>
              <span className="text-neutral-500">· lançado às {fmtHora(f.atualizada_em)}</span>
            </div>
            {f.lancada_por_coordenacao && (
              <Aviso tipo="alerta">
                Lançado pela coordenação ({f.lancada_por_coordenacao.nome}). Motivo: <strong>{f.lancada_por_coordenacao.motivo}</strong>
              </Aviso>
            )}

            <section>
              <h3 className="mb-1.5 text-xs font-bold tracking-widest text-red-700 uppercase">Faltas ({faltas.length})</h3>
              {faltas.length === 0 ? <p className="text-sm text-neutral-500">Nenhuma falta.</p> : <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">{faltas.map((a) => <li key={a.id} className="px-3 py-2 text-sm font-medium text-neutral-900">{a.nome}</li>)}</ul>}
            </section>
            <section>
              <h3 className="mb-1.5 text-xs font-bold tracking-widest text-laranja-700 uppercase">Justificadas ({justificadas.length})</h3>
              {justificadas.length === 0 ? (
                <p className="text-sm text-neutral-500">Nenhuma justificada.</p>
              ) : (
                <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-200">
                  {justificadas.map((a) => (
                    <li key={a.id} className="px-3 py-2 text-sm">
                      <span className="font-medium text-neutral-900">{a.nome}</span>
                      {a.observacao && <span className="block text-xs text-neutral-500">{a.observacao}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section>
              <button type="button" onClick={() => setMostrarPresentes((m) => !m)} className="text-xs font-bold tracking-widest text-genoma-700 uppercase hover:underline">
                Presentes ({presentes.length}) {mostrarPresentes ? "▴" : "▾"}
              </button>
              {mostrarPresentes && (
                <ul className="anim-sobe mt-1.5 columns-1 gap-4 rounded-xl border border-neutral-200 px-3 py-2 text-sm text-neutral-800 sm:columns-2">
                  {presentes.map((a) => (
                    <li key={a.id} className="py-0.5">{a.nome}</li>
                  ))}
                </ul>
              )}
            </section>

            {alvo && (
              <div className="flex justify-end border-t border-neutral-100 pt-3">
                <Botao variante="secundario" onClick={() => onAgir(alvo)}>
                  Corrigir como {alvo.professor.split(" ")[0]}
                </Botao>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
