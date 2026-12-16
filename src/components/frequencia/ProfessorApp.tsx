"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError, api } from "@/lib/frequencia/api";
import { addDias, diaSemana, fmtData, fmtHora, hojeBR } from "@/lib/frequencia/datas";
import { rotuloTurma, type FichaChamada, type Status, type Turma } from "@/lib/frequencia/tipos";
import { useSessao } from "@/lib/frequencia/useSessao";
import AreaShell from "./AreaShell";
import { Aviso, Botao, Card, Spinner, Vazio, campo } from "./ui";

const OPCOES: Array<{ s: Status; rotulo: string; curto: string; ativo: string }> = [
  { s: "P", rotulo: "Presente", curto: "P", ativo: "bg-genoma-500 text-white border-genoma-500" },
  { s: "F", rotulo: "Falta", curto: "F", ativo: "bg-red-600 text-white border-red-600" },
  { s: "J", rotulo: "Falta justificada", curto: "J", ativo: "bg-laranja-500 text-white border-laranja-500" },
];

const ULTIMA_TURMA = "genoma:frequencia:ultima-turma";

export default function ProfessorApp() {
  const { sessao, pronto, sair, expirou } = useSessao("professor");
  const [turmas, setTurmas] = useState<Turma[] | null>(null);
  const [turmaId, setTurmaId] = useState("");
  const [data, setData] = useState(hojeBR());
  const [ficha, setFicha] = useState<FichaChamada | null>(null);
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [obs, setObs] = useState<Record<string, string>>({});
  const [sujo, setSujo] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");

  const hoje = hojeBR();
  const tratar = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) return expirou();
      setErro(e instanceof Error ? e.message : "Algo deu errado.");
    },
    [expirou],
  );

  // turmas liberadas para o professor
  useEffect(() => {
    if (!pronto) return;
    api<Turma[]>("/turmas")
      .then((t) => {
        setTurmas(t);
        let ultima = "";
        try {
          ultima = localStorage.getItem(ULTIMA_TURMA) ?? "";
        } catch {
          /* ignore */
        }
        setTurmaId(t.find((x) => x.id === ultima)?.id ?? t[0]?.id ?? "");
      })
      .catch(tratar);
  }, [pronto, tratar]);

  // lista de chamada da turma e do dia
  useEffect(() => {
    if (!turmaId) return;
    let vivo = true;
    setCarregando(true);
    setErro("");
    setOk("");
    api<FichaChamada>(`/chamadas?turma_id=${turmaId}&data=${data}`)
      .then((f) => {
        if (!vivo) return;
        setFicha(f);
        const s: Record<string, Status> = {};
        const o: Record<string, string> = {};
        for (const a of f.alunos) {
          s[a.id] = a.status ?? "P"; // chamada nova começa com todos presentes
          if (a.observacao) o[a.id] = a.observacao;
        }
        setStatus(s);
        setObs(o);
        setSujo(false);
      })
      .catch((e) => vivo && tratar(e))
      .finally(() => vivo && setCarregando(false));
    return () => {
      vivo = false;
    };
  }, [turmaId, data, tratar]);

  /** Troca de turma/dia pedindo confirmação se houver alterações não salvas. */
  function trocar(fn: () => void) {
    if (sujo && !window.confirm("Você tem alterações que ainda não foram salvas. Descartar?")) return;
    fn();
  }

  const marcar = (id: string, s: Status) => {
    setStatus((m) => ({ ...m, [id]: s }));
    setSujo(true);
    setOk("");
  };
  const todosPresentes = () => {
    if (!ficha) return;
    setStatus(Object.fromEntries(ficha.alunos.map((a) => [a.id, "P" as Status])));
    setSujo(true);
    setOk("");
  };

  const contagem = useMemo(() => {
    const c = { P: 0, F: 0, J: 0 };
    for (const a of ficha?.alunos ?? []) c[status[a.id] ?? "P"] += 1;
    return c;
  }, [ficha, status]);

  async function salvar() {
    if (!ficha) return;
    setSalvando(true);
    setErro("");
    try {
      const r = await api<{ atualizada_em: string }>("/chamadas", {
        method: "PUT",
        body: {
          turma_id: ficha.turma.id,
          data: ficha.data,
          presencas: ficha.alunos.map((a) => ({
            aluno_id: a.id,
            status: status[a.id] ?? "P",
            observacao: status[a.id] === "P" ? null : (obs[a.id]?.trim() || null),
          })),
        },
      });
      setFicha({ ...ficha, lancada: true, atualizada_em: r.atualizada_em });
      setSujo(false);
      setOk(`Chamada salva às ${fmtHora(r.atualizada_em)}.`);
    } catch (e) {
      tratar(e);
    } finally {
      setSalvando(false);
    }
  }

  const turmaAtual = turmas?.find((t) => t.id === turmaId);
  const dataFutura = data > hoje;

  return (
    <AreaShell sessao={sessao} sair={sair} titulo="Lançar frequência" subtitulo="Escolha a turma e o dia, marque as faltas e salve. Quem não for marcado fica presente.">
      {!turmas ? (
        <Spinner texto="Carregando suas turmas…" />
      ) : turmas.length === 0 ? (
        <Aviso tipo="alerta">Nenhuma turma foi liberada para você ainda. Fale com a coordenação.</Aviso>
      ) : (
        <div className="space-y-5">
          {/* ------------------------------------------------------------ turma e dia */}
          <Card className="p-5">
            <div className="grid gap-5 md:grid-cols-[1fr_auto]">
              <div>
                <p className="mb-2 text-sm font-semibold text-neutral-800">Turma</p>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Turma">
                  {turmas.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      role="radio"
                      aria-checked={t.id === turmaId}
                      onClick={() =>
                        trocar(() => {
                          setTurmaId(t.id);
                          try {
                            localStorage.setItem(ULTIMA_TURMA, t.id);
                          } catch {
                            /* ignore */
                          }
                        })
                      }
                      className={`btn-hover rounded-xl border px-4 py-2.5 text-left text-sm transition ${
                        t.id === turmaId ? "border-genoma-500 bg-genoma-50 text-genoma-900" : "border-neutral-300 bg-white text-neutral-700 hover:border-genoma-500/60"
                      }`}
                    >
                      <span className="block font-bold">{t.nome}</span>
                      <span className="block text-xs text-neutral-500">
                        {[t.serie, t.turno && t.turno.charAt(0) + t.turno.slice(1).toLowerCase()].filter(Boolean).join(" · ")} · {t.total_alunos} alunos
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="dia" className="mb-2 block text-sm font-semibold text-neutral-800">
                  Dia
                </label>
                <div className="flex items-center gap-2">
                  <Botao variante="secundario" className="px-3" aria-label="Dia anterior" onClick={() => trocar(() => setData(addDias(data, -1)))}>
                    ‹
                  </Botao>
                  <input
                    id="dia"
                    type="date"
                    className={`${campo} w-auto`}
                    value={data}
                    max={hoje}
                    onChange={(e) => e.target.value && trocar(() => setData(e.target.value))}
                  />
                  <Botao variante="secundario" className="px-3" aria-label="Próximo dia" disabled={data >= hoje} onClick={() => trocar(() => setData(addDias(data, 1)))}>
                    ›
                  </Botao>
                </div>
                <p className="mt-1.5 text-xs text-neutral-500">
                  {diaSemana(data)}, {fmtData(data)}
                  {data !== hoje && (
                    <button type="button" onClick={() => trocar(() => setData(hoje))} className="ml-2 font-semibold text-genoma-700 underline underline-offset-2">
                      ir para hoje
                    </button>
                  )}
                </p>
              </div>
            </div>
          </Card>

          {erro && <Aviso tipo="erro">{erro}</Aviso>}

          {carregando && <Spinner texto="Carregando a lista de chamada…" />}

          {ficha && !carregando && (
            <>
              {ficha.sem_aula && !dataFutura && (
                <Aviso tipo="alerta">
                  <strong>{ficha.sem_aula.motivo}</strong>: normalmente não há aula neste dia. Lance só se a turma teve aula.
                </Aviso>
              )}
              {ficha.lancada && (
                <Aviso tipo="sucesso">
                  Você já lançou esta chamada às <strong>{fmtHora(ficha.atualizada_em)}</strong>. Pode corrigir e salvar de novo.
                </Aviso>
              )}
              {ficha.outras_chamadas.length > 0 && (
                <Aviso>
                  Também lançaram nesta turma e dia:{" "}
                  {ficha.outras_chamadas.map((o) => `${o.professor} (${fmtHora(o.atualizada_em)})`).join(", ")}. Cada professor lança a sua chamada.
                </Aviso>
              )}

              <Card>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 p-4 sm:px-5">
                  <div>
                    <h2 className="text-lg font-semibold text-neutral-900">{turmaAtual ? rotuloTurma(turmaAtual) : ficha.turma.nome}</h2>
                    <p className="text-sm text-neutral-500">{ficha.alunos.length} alunos</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold" aria-live="polite">
                    <span className="rounded-full bg-genoma-50 px-3 py-1 text-genoma-700">{contagem.P} presentes</span>
                    <span className="rounded-full bg-red-50 px-3 py-1 text-red-700">{contagem.F} faltas</span>
                    <span className="rounded-full bg-laranja-50 px-3 py-1 text-laranja-700">{contagem.J} justificadas</span>
                  </div>
                </div>

                {ficha.alunos.length === 0 ? (
                  <div className="p-5">
                    <Vazio>Esta turma ainda não tem alunos cadastrados. Peça à coordenação para importar a lista.</Vazio>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-end border-b border-neutral-100 px-4 py-2 sm:px-5">
                      <button type="button" onClick={todosPresentes} className="rounded-md px-2 py-1 text-sm font-semibold text-genoma-700 hover:bg-genoma-50">
                        Marcar todos presentes
                      </button>
                    </div>
                    <ol className="divide-y divide-neutral-100">
                      {ficha.alunos.map((a, i) => {
                        const s = status[a.id] ?? "P";
                        return (
                          <li key={a.id} className={`px-4 py-3 sm:px-5 ${s !== "P" ? "bg-red-50/40" : ""}`}>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                              <span className="w-6 shrink-0 text-right text-sm text-neutral-400 tabular-nums">{i + 1}</span>
                              <span className="min-w-0 flex-1 text-[15px] font-medium text-neutral-900">
                                {a.nome}
                                {!a.ativo && <span className="ml-2 text-xs font-normal text-neutral-400">(saiu da turma)</span>}
                              </span>
                              <div className="flex gap-1.5" role="radiogroup" aria-label={`Frequência de ${a.nome}`}>
                                {OPCOES.map((o) => (
                                  <button
                                    key={o.s}
                                    type="button"
                                    role="radio"
                                    aria-checked={s === o.s}
                                    aria-label={o.rotulo}
                                    title={o.rotulo}
                                    onClick={() => marcar(a.id, o.s)}
                                    className={`flex size-11 items-center justify-center rounded-lg border text-base font-bold transition focus-visible:ring-4 focus-visible:ring-genoma-500/25 focus-visible:outline-none ${
                                      s === o.s ? o.ativo : "border-neutral-300 bg-white text-neutral-500 hover:border-neutral-400"
                                    }`}
                                  >
                                    {o.curto}
                                  </button>
                                ))}
                              </div>
                            </div>
                            {s !== "P" && (
                              <input
                                className={`${campo} mt-2 ml-10 w-[calc(100%-2.5rem)] py-2 text-sm`}
                                placeholder="Observação (opcional)"
                                maxLength={200}
                                value={obs[a.id] ?? ""}
                                onChange={(e) => {
                                  setObs((m) => ({ ...m, [a.id]: e.target.value }));
                                  setSujo(true);
                                }}
                                aria-label={`Observação sobre ${a.nome}`}
                              />
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  </>
                )}
              </Card>
            </>
          )}
        </div>
      )}

      {/* barra fixa: salvar e relatório */}
      {ficha && !carregando && ficha.alunos.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-neutral-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <p className="text-sm text-neutral-600" aria-live="polite">
              {ok ? <strong className="text-genoma-700">✓ {ok}</strong> : sujo || !ficha.lancada ? "Chamada ainda não salva." : "Tudo salvo."}
            </p>
            <div className="flex items-center gap-2">
              <Link
                href={`/frequencia/relatorio?turma=${ficha.turma.id}&data=${data}`}
                className="btn-hover rounded-lg border border-genoma-500 px-4 py-2.5 text-sm font-bold text-genoma-700 hover:bg-genoma-50"
              >
                Relatório semanal
              </Link>
              <Botao onClick={salvar} disabled={salvando || dataFutura || (!sujo && ficha.lancada)}>
                {salvando ? "Salvando…" : ficha.lancada ? "Salvar alterações" : "Salvar chamada"}
              </Botao>
            </div>
          </div>
        </div>
      )}
    </AreaShell>
  );
}
