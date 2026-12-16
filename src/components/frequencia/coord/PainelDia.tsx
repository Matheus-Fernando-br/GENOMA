"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/frequencia/api";
import { addDias, diaSemana, diaSemanaCurto, fmtData, fmtDiaMes, fmtHora, hojeBR } from "@/lib/frequencia/datas";
import { rotuloTurma, type Painel } from "@/lib/frequencia/tipos";
import { Aviso, Botao, Card, Kpi, Selo, Spinner, Titulo, Vazio, campo } from "../ui";

const STATUS = {
  ok: { texto: "Lançou tudo", cor: "ok" },
  parcial: { texto: "Lançou parte", cor: "alerta" },
  pendente: { texto: "Não lançou", cor: "erro" },
  sem_aula: { texto: "Sem aula", cor: "neutro" },
  sem_turma: { texto: "Sem turma liberada", cor: "neutro" },
} as const;
const ORDEM = { pendente: 0, parcial: 1, sem_turma: 2, ok: 3, sem_aula: 4 } as const;

export default function PainelDia({ onErro }: { onErro: (e: unknown) => void }) {
  const hoje = hojeBR();
  const [data, setData] = useState(hoje);
  const [p, setP] = useState<Painel | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [soPendentes, setSoPendentes] = useState(false);

  const carregar = useCallback(
    async (silencioso = false) => {
      if (!silencioso) setCarregando(true);
      try {
        setP(await api<Painel>(`/coord/painel?data=${data}`));
      } catch (e) {
        onErro(e);
      } finally {
        setCarregando(false);
      }
    },
    [data, onErro],
  );

  useEffect(() => {
    carregar();
    // no dia de hoje, atualiza sozinho a cada minuto
    if (data !== hoje) return;
    const t = setInterval(() => carregar(true), 60_000);
    return () => clearInterval(t);
  }, [carregar, data, hoje]);

  const k = p?.kpis;
  const profs = [...(p?.professores ?? [])].filter((x) => !soPendentes || x.status === "pendente" || x.status === "parcial").sort((a, b) => ORDEM[a.status] - ORDEM[b.status] || a.nome.localeCompare(b.nome, "pt-BR"));

  return (
    <div className="space-y-5">
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Titulo>Painel do dia</Titulo>
            <p className="mt-1 text-lg font-semibold text-neutral-900 capitalize">
              {diaSemana(data)}, {fmtData(data)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Botao variante="secundario" className="px-3" aria-label="Dia anterior" onClick={() => setData(addDias(data, -1))}>
              ‹
            </Botao>
            <input type="date" className={`${campo} w-auto`} value={data} max={hoje} onChange={(e) => e.target.value && setData(e.target.value)} aria-label="Escolher o dia" />
            <Botao variante="secundario" className="px-3" aria-label="Próximo dia" disabled={data >= hoje} onClick={() => setData(addDias(data, 1))}>
              ›
            </Botao>
            {data !== hoje && (
              <Botao variante="fantasma" onClick={() => setData(hoje)}>
                Hoje
              </Botao>
            )}
          </div>
        </div>
      </Card>

      {carregando && !p && <Spinner texto="Carregando o painel…" />}

      {p && k && (
        <>
          {!p.util && <Aviso tipo="alerta"><strong>{p.motivo}</strong>: não há aula neste dia, então ninguém precisa lançar frequência.</Aviso>}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Kpi rotulo="Lançadas" valor={`${k.lancadas}/${k.esperadas}`} detalhe="chamadas do dia" cor={p.util && k.pendentes > 0 ? "alerta" : "ok"} />
            <Kpi rotulo="Pendentes" valor={p.util ? k.pendentes : "—"} detalhe="ainda sem lançamento" cor={p.util && k.pendentes > 0 ? "erro" : "ok"} />
            <Kpi rotulo="Presença" valor={k.percentual_presenca === null ? "—" : `${k.percentual_presenca}%`} detalhe={`${k.presentes} presentes`} cor="ok" />
            <Kpi rotulo="Faltas" valor={k.faltas} detalhe={`${k.justificadas} justificadas`} cor={k.faltas ? "erro" : undefined} />
            <Kpi rotulo="Alunos ativos" valor={k.alunos} detalhe={`${k.turmas} turmas · ${k.professores} professores`} />
          </div>

          {/* ------------------------------------------------------------ professores */}
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 p-4 sm:px-5">
              <Titulo>Quem lançou e quem não lançou</Titulo>
              <label className="flex items-center gap-2 text-sm text-neutral-600">
                <input type="checkbox" checked={soPendentes} onChange={(e) => setSoPendentes(e.target.checked)} className="size-4 accent-genoma-500" />
                Mostrar só pendentes
              </label>
            </div>
            {profs.length === 0 ? (
              <div className="p-5">
                <Vazio>{soPendentes ? "Nenhuma pendência. 🎉" : "Nenhum professor cadastrado ainda. Cadastre em “Professores”, logo abaixo."}</Vazio>
              </div>
            ) : (
              <ul className="divide-y divide-neutral-100" data-testid="painel-professores">
                {profs.map((pr) => {
                  const st = STATUS[pr.status];
                  return (
                    <li key={pr.id} className="px-4 py-3.5 sm:px-5" data-prof={pr.nome} data-status={pr.status}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-neutral-900">{pr.nome}</p>
                        <Selo cor={st.cor}>
                          {pr.status === "ok" ? "✓ " : pr.status === "pendente" ? "✗ " : ""}
                          {st.texto}
                          {pr.esperadas > 0 && p.util && ` (${pr.lancadas}/${pr.esperadas})`}
                        </Selo>
                      </div>
                      {pr.turmas.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {pr.turmas.map((t) => (
                            <span
                              key={t.id}
                              className={`rounded-lg border px-3 py-1.5 text-xs ${t.lancada ? "border-genoma-500/30 bg-genoma-50 text-genoma-900" : p.util ? "border-red-200 bg-red-50 text-red-700" : "border-neutral-200 bg-neutral-50 text-neutral-500"}`}
                            >
                              <strong>{t.nome}</strong> {t.lancada ? `✓ ${fmtHora(t.atualizada_em)} · ${t.presentes}P ${t.faltas}F ${t.justificadas}J` : p.util ? "✗ não lançou" : "—"}
                            </span>
                          ))}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* ------------------------------------------------------------ tendência */}
            <Card className="p-4 sm:p-5">
              <Titulo>Semana</Titulo>
              <div className="mt-4 grid grid-cols-5 gap-2">
                {p.tendencia.map((d) => (
                  <button
                    key={d.data}
                    type="button"
                    onClick={() => setData(d.data)}
                    className={`rounded-xl p-2 text-center transition hover:bg-neutral-50 ${d.data === p.data ? "ring-2 ring-genoma-500" : ""}`}
                    aria-label={`Ver ${diaSemanaCurto(d.data)} ${fmtDiaMes(d.data)}`}
                  >
                    <div className="mx-auto flex h-24 w-9 items-end overflow-hidden rounded-md bg-neutral-100">
                      <div className="w-full bg-genoma-500 transition-all" style={{ height: `${d.percentual_presenca ?? 0}%` }} />
                    </div>
                    <p className="mt-1.5 text-xs font-bold text-neutral-800">{d.percentual_presenca === null ? "—" : `${d.percentual_presenca}%`}</p>
                    <p className="text-[11px] text-neutral-500">
                      {diaSemanaCurto(d.data)} {fmtDiaMes(d.data)}
                    </p>
                    <p className="text-[11px] text-neutral-400">{d.util ? `${d.lancadas}/${d.esperadas} lanç.` : "sem aula"}</p>
                  </button>
                ))}
              </div>
            </Card>

            {/* ------------------------------------------------------------ atenção */}
            <Card className="p-4 sm:p-5">
              <Titulo>Alunos com mais faltas (30 dias)</Titulo>
              {p.alunos_atencao.length === 0 ? (
                <p className="mt-4 text-sm text-neutral-500">Nenhuma falta registrada nos últimos 30 dias.</p>
              ) : (
                <ol className="mt-3 divide-y divide-neutral-100">
                  {p.alunos_atencao.map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-neutral-900">{a.nome}</span>
                        <span className="text-xs text-neutral-500">Turma {a.turma ?? "—"}</span>
                      </span>
                      <Selo cor="erro">
                        {a.faltas} falta{a.faltas > 1 ? "s" : ""}
                      </Selo>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>

          {/* ------------------------------------------------------------ turmas */}
          <Card className="p-4 sm:p-5">
            <Titulo>Turmas no dia</Titulo>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {p.turmas.map((t) => (
                <div key={t.id} className="rounded-xl border border-neutral-200 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-neutral-900">{t.nome}</p>
                      <p className="text-xs text-neutral-500">{rotuloTurma({ nome: "", serie: t.serie, turno: t.turno }).replace(/^ · /, "")} · {t.total_alunos} alunos</p>
                    </div>
                    {t.lancada ? <Selo cor="ok">✓ lançada</Selo> : p.util ? <Selo cor="erro">sem lançamento</Selo> : <Selo>—</Selo>}
                  </div>
                  {t.lancada && (
                    <>
                      <div className="mt-2.5 flex h-2 overflow-hidden rounded-full bg-neutral-100" aria-hidden>
                        <div className="bg-genoma-500" style={{ width: `${(t.presentes / Math.max(1, t.presentes + t.faltas + t.justificadas)) * 100}%` }} />
                        <div className="bg-laranja-500" style={{ width: `${(t.justificadas / Math.max(1, t.presentes + t.faltas + t.justificadas)) * 100}%` }} />
                        <div className="bg-red-500" style={{ width: `${(t.faltas / Math.max(1, t.presentes + t.faltas + t.justificadas)) * 100}%` }} />
                      </div>
                      <p className="mt-1.5 text-xs text-neutral-600">
                        {t.presentes} presentes · {t.faltas} faltas · {t.justificadas} justificadas
                      </p>
                      <p className="text-[11px] text-neutral-400">por {t.lancada_por.join(", ")}</p>
                    </>
                  )}
                </div>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
