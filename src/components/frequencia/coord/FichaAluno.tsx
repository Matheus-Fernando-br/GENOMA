"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/frequencia/api";
import { diaSemanaCurto, fmtData, hojeBR, limitesDaSemana, limitesDoMes } from "@/lib/frequencia/datas";
import { rotuloTurma, type Celula, type FichaAluno as Ficha } from "@/lib/frequencia/tipos";
import Icone from "../icones";
import RegistrosDia from "./RegistrosDia";
import { Aviso, Kpi, Modal, Selo, Spinner, campo } from "../ui";

export type Modo = "dia" | "semana" | "mes" | "periodo";
const MODOS: Array<[Modo, string]> = [
  ["dia", "Dia"],
  ["semana", "Semana"],
  ["mes", "Mês"],
  ["periodo", "Período"],
];

export const ROTULO: Record<string, { texto: string; cor: "ok" | "erro" | "alerta" | "neutro" }> = {
  P: { texto: "Presente", cor: "ok" },
  F: { texto: "Faltou", cor: "erro" },
  J: { texto: "Falta justificada", cor: "alerta" },
  "*": { texto: "Divergente (pendente)", cor: "neutro" },
};
export const situacao = (c: Celula, semAula: string | null) => (c ? ROTULO[c] : { texto: semAula ?? "Sem lançamento", cor: "neutro" as const });

/** Calcula de/até a partir do modo e do valor escolhido. */
export function intervalo(modo: Modo, dia: string, mes: string, de: string, ate: string): { de: string; ate: string } {
  if (modo === "dia") return { de: dia, ate: dia };
  if (modo === "semana") return limitesDaSemana(dia);
  if (modo === "mes") return limitesDoMes(mes);
  return { de, ate };
}

export default function FichaAluno({ alunoId, nome, onFechar, onErro }: { alunoId: string | null; nome: string; onFechar: () => void; onErro: (e: unknown) => void }) {
  const hoje = hojeBR();
  const [modo, setModo] = useState<Modo>("mes");
  const [dia, setDia] = useState(hoje);
  const [mes, setMes] = useState(hoje.slice(0, 7));
  const [de, setDe] = useState(limitesDoMes(hoje.slice(0, 7)).de);
  const [ate, setAte] = useState(hoje);
  const [f, setF] = useState<Ficha | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [soOcorrencias, setSoOcorrencias] = useState(false);
  const [abertos, setAbertos] = useState<string[]>([]);

  const { de: ini, ate: fim } = useMemo(() => intervalo(modo, dia, mes, de, ate), [modo, dia, mes, de, ate]);
  const valido = Boolean(alunoId) && ini <= fim;

  useEffect(() => {
    setModo("mes");
    setF(null);
    setSoOcorrencias(false);
    setAbertos([]);
  }, [alunoId]);

  useEffect(() => {
    if (!alunoId || !valido) return;
    let vivo = true;
    setCarregando(true);
    api<Ficha>(`/coord/alunos/${alunoId}/frequencia?de=${ini}&ate=${fim}`)
      .then((x) => vivo && setF(x))
      .catch((e) => vivo && onErro(e))
      .finally(() => vivo && setCarregando(false));
    return () => {
      vivo = false;
    };
  }, [alunoId, ini, fim, valido, onErro]);

  const dias = (f?.dias ?? []).filter((d) => !soOcorrencias || d.status === "F" || d.status === "J" || d.status === "*");
  const a = f?.aluno;

  return (
    <Modal aberto={Boolean(alunoId)} onFechar={onFechar} titulo={nome} largura="max-w-3xl">
      <div className="space-y-5 p-5">
        {/* ------------------------------------------------------------ dados do aluno */}
        <section className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-2xl bg-neutral-50 p-4 text-sm sm:grid-cols-3">
          <Info rotulo="Turma" valor={a?.turma ? rotuloTurma({ nome: a.turma.nome }) : "—"} />
          <Info rotulo="Série" valor={a?.turma?.serie ?? "—"} />
          <Info rotulo="Turno" valor={a?.turma?.turno ? a.turma.turno.charAt(0) + a.turma.turno.slice(1).toLowerCase() : "—"} />
          <Info rotulo="Curso" valor={a?.turma?.curso ?? "—"} />
          <Info rotulo="Matrícula" valor={a?.matricula ?? "—"} />
          <Info rotulo="Ano letivo" valor={a?.turma?.ano_letivo ?? "—"} />
          <Info rotulo="Situação" valor={a ? (a.ativo ? <Selo cor="ok">ativo</Selo> : <Selo>saiu {a.saida_em ? fmtData(a.saida_em) : ""}</Selo>) : "—"} />
        </section>

        {/* ------------------------------------------------------------ período */}
        <section>
          <div className="flex flex-wrap items-end gap-3">
            <div role="radiogroup" aria-label="Tipo de período" className="inline-flex rounded-xl bg-neutral-100 p-1">
              {MODOS.map(([m, nome]) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={modo === m}
                  onClick={() => setModo(m)}
                  className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition ${modo === m ? "bg-white text-genoma-700 shadow-sm" : "text-neutral-600 hover:text-genoma-700"}`}
                >
                  {nome}
                </button>
              ))}
            </div>
            {(modo === "dia" || modo === "semana") && (
              <label className="text-xs font-semibold text-neutral-600">
                {modo === "dia" ? "Dia" : "Qualquer dia da semana"}
                <input type="date" className={`${campo} campo-data mt-1 block w-auto!`} value={dia} max={hoje} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => e.target.value && setDia(e.target.value)} />
              </label>
            )}
            {modo === "mes" && (
              <label className="text-xs font-semibold text-neutral-600">
                Mês
                <input type="month" className={`${campo} campo-data mt-1 block w-auto!`} value={mes} max={hoje.slice(0, 7)} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => e.target.value && setMes(e.target.value)} />
              </label>
            )}
            {modo === "periodo" && (
              <>
                <label className="text-xs font-semibold text-neutral-600">
                  De
                  <input type="date" className={`${campo} campo-data mt-1 block w-auto!`} value={de} max={hoje} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => e.target.value && setDe(e.target.value)} />
                </label>
                <label className="text-xs font-semibold text-neutral-600">
                  Até
                  <input type="date" className={`${campo} campo-data mt-1 block w-auto!`} value={ate} max={hoje} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => e.target.value && setAte(e.target.value)} />
                </label>
              </>
            )}
          </div>
          <p className="mt-2 text-xs text-neutral-500">
            {fmtData(ini)} {ini !== fim && `a ${fmtData(fim)}`}
          </p>
          {!valido && alunoId && <div className="mt-2"><Aviso tipo="alerta">A data inicial precisa ser anterior à final.</Aviso></div>}
        </section>

        {carregando && !f && <Spinner texto="Carregando a frequência…" />}

        {f && (
          <div className={`space-y-4 transition-opacity ${carregando ? "opacity-60" : ""}`}>
            {/* ------------------------------------------------------------ resumo */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Kpi rotulo="Presença" valor={f.resumo.percentual === null ? "—" : `${f.resumo.percentual}%`} detalhe={`${f.resumo.dias_letivos} dia(s) lançado(s)${f.resumo.parciais ? ` · ${f.resumo.parciais} divergente(s)` : ""}`} cor={f.resumo.percentual !== null && f.resumo.percentual < 75 ? "erro" : "ok"} />
              <Kpi rotulo="Presentes" valor={f.resumo.presentes} cor="ok" />
              <Kpi rotulo="Faltas" valor={f.resumo.faltas} cor={f.resumo.faltas ? "erro" : undefined} />
              <Kpi rotulo="Justificadas" valor={f.resumo.justificadas} cor={f.resumo.justificadas ? "alerta" : undefined} detalhe={f.resumo.sem_registro ? `${f.resumo.sem_registro} dia(s) sem lançamento` : undefined} />
            </div>

            {/* ------------------------------------------------------------ dia a dia */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold tracking-widest text-genoma-700 uppercase">Dia a dia</h3>
                <label className="flex items-center gap-2 text-sm text-neutral-600">
                  <input type="checkbox" className="size-4 accent-genoma-500" checked={soOcorrencias} onChange={(e) => setSoOcorrencias(e.target.checked)} />
                  Só faltas
                </label>
              </div>
              {dias.length === 0 ? (
                <p className="rounded-xl border border-dashed border-neutral-300 px-4 py-6 text-center text-sm text-neutral-500">{soOcorrencias ? "Nenhuma falta no período. 🎉" : "Nenhum dia no período."}</p>
              ) : (
                <ul className="anim-lista divide-y divide-neutral-100 overflow-hidden rounded-xl border border-neutral-200">
                  {dias.map((d) => {
                    const s = situacao(d.status, d.util || d.sem_aula === null ? null : d.sem_aula);
                    return (
                      <li key={d.data} className={`px-3.5 py-2.5 text-sm ${d.status === "F" ? "bg-red-50/50" : d.status === "J" ? "bg-laranja-50/60" : d.status === "*" ? "bg-laranja-50/40" : !d.util ? "bg-neutral-50 text-neutral-500" : ""}`}>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="w-28 shrink-0 font-semibold tabular-nums">
                            {diaSemanaCurto(d.data)} {fmtData(d.data).slice(0, 5)}
                          </span>
                          <Selo cor={s.cor}>{s.texto}</Selo>
                          <span className="min-w-0 flex-1 text-xs text-neutral-500">
                            {d.professores.length > 0 && <>por {d.professores.join(", ")}{d.por_coordenacao && " (coordenação)"}</>}
                            {d.observacoes.length > 0 && <> · {d.observacoes.join(" · ")}</>}
                          </span>
                          {d.registros.length > 0 && d.status !== "*" && !d.resolucao && (
                            <button
                              type="button"
                              onClick={() => setAbertos((a) => (a.includes(d.data) ? a.filter((x) => x !== d.data) : [...a, d.data]))}
                              aria-expanded={abertos.includes(d.data)}
                              className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-semibold text-genoma-700 hover:bg-genoma-50"
                            >
                              <Icone nome="olho" className="size-3.5" /> {abertos.includes(d.data) ? "Ocultar" : "Quem registrou"}
                            </button>
                          )}
                        </div>
                        {d.resolucao && (
                          <p className="mt-2 rounded-lg bg-genoma-50 px-3 py-2 text-xs text-genoma-900 ring-1 ring-genoma-500/20">
                            <strong>Decisão da coordenação: {ROTULO[d.resolucao.status]?.texto ?? d.resolucao.status}</strong>
                            {d.resolucao.por && <> · {d.resolucao.por}</>} — “{d.resolucao.motivo}”. Os registros dos professores abaixo continuam guardados.
                          </p>
                        )}
                        {d.registros.length > 0 && (d.status === "*" || d.resolucao || abertos.includes(d.data)) && <RegistrosDia registros={d.registros} />}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="flex justify-end border-t border-neutral-100 pt-3">
              <Link
                href={`/frequencia/aluno?id=${f.aluno.id}&de=${ini}&ate=${fim}`}
                className="btn-hover inline-flex items-center gap-2 rounded-lg bg-laranja-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-laranja-600"
              >
                <Icone nome="imprimir" /> Imprimir / Salvar PDF
              </Link>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

function Info({ rotulo, valor }: { rotulo: string; valor: React.ReactNode }) {
  return (
    <div>
      <p className="text-[11px] font-semibold tracking-wide text-neutral-500 uppercase">{rotulo}</p>
      <p className="mt-0.5 font-medium text-neutral-900">{valor}</p>
    </div>
  );
}
