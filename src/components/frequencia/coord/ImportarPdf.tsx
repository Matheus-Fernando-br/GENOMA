"use client";

import { ordenarTurmas } from "@/lib/frequencia/tipos";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/frequencia/api";
import { fmtData, fmtDataHora } from "@/lib/frequencia/datas";
import type { Escopo, HistoricoImportacao, PreviaImportacao } from "@/lib/frequencia/tipos";
import Icone from "../icones";
import { Aviso, Botao, Card, Kpi, Selo, Spinner, Titulo } from "../ui";

const SITUACAO: Record<string, string> = { CANCELOU: "cancelou", CANCELADO: "cancelado", CANCELADA: "cancelada", TRANSFERIDO: "transferido", TRANSFERIDA: "transferida" };

function Lista({ titulo, itens, vazio }: { titulo: string; itens: string[]; vazio?: string }) {
  if (itens.length === 0 && !vazio) return null;
  return (
    <details className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm">
      <summary className="cursor-pointer font-semibold text-neutral-800">
        {titulo} <span className="font-normal text-neutral-500">({itens.length})</span>
      </summary>
      {itens.length === 0 ? (
        <p className="mt-2 text-neutral-500">{vazio}</p>
      ) : (
        <ul className="mt-2 max-h-56 space-y-0.5 overflow-y-auto text-neutral-700">
          {itens.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      )}
    </details>
  );
}

export default function ImportarPdf({ onAplicado, onErro }: { onAplicado: () => void; onErro: (e: unknown) => void }) {
  const entrada = useRef<HTMLInputElement>(null);
  const [previa, setPrevia] = useState<PreviaImportacao | null>(null);
  const [escopo, setEscopo] = useState<Escopo>("turmas_do_pdf");
  const [enviando, setEnviando] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const [aplicando, setAplicando] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState<string | null>(null);
  const [historico, setHistorico] = useState<HistoricoImportacao[]>([]);

  const carregarHistorico = useCallback(async () => {
    try {
      setHistorico(await api<HistoricoImportacao[]>("/coord/importacoes"));
    } catch (e) {
      onErro(e);
    }
  }, [onErro]);
  useEffect(() => {
    carregarHistorico();
  }, [carregarHistorico]);

  async function enviar(arquivo: File | undefined) {
    if (!arquivo) return;
    setErro("");
    setSucesso(null);
    setPrevia(null);
    if (!/\.pdf$/i.test(arquivo.name) && arquivo.type !== "application/pdf") {
      setErro("Envie um arquivo PDF.");
      return;
    }
    setEnviando(true);
    try {
      const form = new FormData();
      form.append("arquivo", arquivo);
      const r = await api<PreviaImportacao>("/coord/importacoes", { method: "POST", form });
      setPrevia(r);
      setEscopo("turmas_do_pdf");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível ler o PDF.");
      if ((e as { status?: number }).status === 401) onErro(e);
    } finally {
      setEnviando(false);
      if (entrada.current) entrada.current.value = "";
    }
  }

  async function mudarEscopo(novo: Escopo) {
    if (!previa) return;
    setEscopo(novo);
    setAtualizando(true);
    try {
      setPrevia(await api<PreviaImportacao>(`/coord/importacoes/${previa.id}?escopo=${novo}`));
    } catch (e) {
      onErro(e);
    } finally {
      setAtualizando(false);
    }
  }

  async function confirmar() {
    if (!previa) return;
    setAplicando(true);
    setErro("");
    try {
      const r = await api<{ aplicado: { criados: number; movidos: number; reativados: number; inativados: number } }>(`/coord/importacoes/${previa.id}/confirmar`, { method: "POST", body: { escopo } });
      const a = r.aplicado;
      setSucesso(`Lista atualizada: ${a.criados} novo(s), ${a.movidos} mudaram de turma, ${a.reativados} voltaram, ${a.inativados} saíram da lista. Nenhuma frequência foi apagada.`);
      setPrevia(null);
      onAplicado();
      carregarHistorico();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível aplicar a atualização.");
    } finally {
      setAplicando(false);
    }
  }

  async function cancelar() {
    if (previa) await api(`/coord/importacoes/${previa.id}/cancelar`, { method: "POST" }).catch(() => {});
    setPrevia(null);
    carregarHistorico();
  }

  const r = previa?.resumo;
  const muitosSaindo = r && r.inativados > 0 && r.inativados >= Math.max(10, (r.mantidos + r.movidos + r.inativados) * 0.25);

  return (
    <Card className="p-4 sm:p-5">
      <Titulo icone="importar">Importar lista de alunos (PDF)</Titulo>
      <p className="mt-1 text-sm text-neutral-600">
        Envie o relatório <strong>“Alunos por Turma”</strong> em PDF. O sistema reconhece as turmas e os alunos, mostra o que vai mudar e só aplica depois que você confirmar. Use a cada trimestre: <strong>nada da frequência já lançada é apagado.</strong>
      </p>

      {sucesso && (
        <div className="mt-4">
          <Aviso tipo="sucesso">✓ {sucesso}</Aviso>
        </div>
      )}

      {!previa && (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={(e) => {
            e.preventDefault();
            setArrastando(false);
            enviar(e.dataTransfer.files?.[0]);
          }}
          className={`mt-4 flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-8 text-center transition hover:border-genoma-500 hover:bg-genoma-50/40 ${arrastando ? "border-genoma-500 bg-genoma-50" : "border-neutral-300"}`}
        >
          <input ref={entrada} id="pdf-alunos" type="file" accept="application/pdf,.pdf" className="sr-only" onChange={(e) => enviar(e.target.files?.[0])} />
          {enviando ? (
            <Spinner texto="Lendo o PDF…" />
          ) : (
            <>
              <span className="flex size-14 items-center justify-center rounded-2xl bg-genoma-50 text-genoma-600"><Icone nome="importar" className="size-7" /></span>
              <span className="font-semibold text-neutral-800">Clique para escolher o PDF ou arraste até aqui</span>
              <span className="text-xs text-neutral-500">Pode enviar um PDF por vez (ex.: Fundamental, depois Ensino Médio).</span>
            </>
          )}
        </label>
      )}

      {erro && (
        <div className="mt-4">
          <Aviso tipo="erro">{erro}</Aviso>
        </div>
      )}

      {previa && r && (
        <div className="mt-4 space-y-4" data-testid="previa-importacao">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm">
              <strong>{previa.arquivo}</strong> · ano letivo {previa.anoLetivo} · {previa.turmas.length} turma(s) · {r.totalNoPdf} linhas de alunos
            </p>
            <Selo>conferência: nada foi alterado ainda</Selo>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            <Kpi rotulo="Novos" valor={r.novos} cor={r.novos ? "ok" : undefined} />
            <Kpi rotulo="Mantidos" valor={r.mantidos} />
            <Kpi rotulo="Mudaram de turma" valor={r.movidos} cor={r.movidos ? "alerta" : undefined} />
            <Kpi rotulo="Voltaram" valor={r.reativados} cor={r.reativados ? "ok" : undefined} />
            <Kpi rotulo="Saem das chamadas" valor={r.inativados} cor={r.inativados ? "erro" : undefined} detalhe="ficam inativos, com histórico" />
            <Kpi rotulo="Cancel./transf. ignorados" valor={r.ignoradosSaidos} detalhe="nunca estiveram no sistema" />
          </div>

          <fieldset className="rounded-xl border border-neutral-200 p-3">
            <legend className="px-1 text-sm font-semibold">Quem deve sair das chamadas se não estiver na lista?</legend>
            <div className="space-y-2 text-sm">
              <label className="flex cursor-pointer items-start gap-2">
                <input type="radio" name="escopo" className="mt-1 accent-genoma-500" checked={escopo === "turmas_do_pdf"} onChange={() => mudarEscopo("turmas_do_pdf")} />
                <span>
                  <strong>Só nas turmas que aparecem neste PDF</strong> <Selo cor="ok">recomendado</Selo>
                  <span className="block text-neutral-500">As outras turmas não são tocadas. Ideal quando você envia um PDF por vez.</span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-2">
                <input type="radio" name="escopo" className="mt-1 accent-genoma-500" checked={escopo === "escola_toda"} onChange={() => mudarEscopo("escola_toda")} />
                <span>
                  <strong>Em toda a escola</strong>
                  <span className="block text-neutral-500">Todo aluno ativo que não estiver neste PDF sai das chamadas. Use só se o PDF tiver a escola inteira.</span>
                </span>
              </label>
            </div>
          </fieldset>

          {muitosSaindo && (
            <Aviso tipo="alerta">
              <strong>Atenção:</strong> {r.inativados} alunos ativos não estão neste PDF e sairiam das chamadas. Confira se o arquivo está completo antes de confirmar.
            </Aviso>
          )}

          <div className="space-y-2" aria-busy={atualizando}>
            <Lista titulo="Turmas encontradas" itens={ordenarTurmas(previa.turmas).map((t) => `${t.nome} — ${[t.serie, t.turno].filter(Boolean).join(" · ")} · ${t.total} linhas${t.saidas ? ` (${t.saidas} cancelado/transferido)` : ""}`)} />
            <Lista titulo="Alunos novos" itens={previa.detalhes.novos.map((a) => `${a.nome} → turma ${a.turma}`)} />
            <Lista titulo="Mudaram de turma" itens={previa.detalhes.movidos.map((a) => `${a.nome}: ${a.de ?? "—"} → ${a.turma}`)} />
            <Lista titulo="Voltaram à lista (reativados)" itens={previa.detalhes.reativados.map((a) => `${a.nome} → turma ${a.turma}`)} />
            <Lista titulo="Estavam ativos e saem das chamadas (ausentes do PDF)" itens={previa.detalhes.inativados.map((a) => `${a.nome} (turma ${a.turma})`)} />
            <Lista titulo="Marcados no PDF como cancelados/transferidos" itens={previa.detalhes.saidos.map((a) => `${a.nome} (${a.turma}) — ${SITUACAO[a.situacao] ?? a.situacao.toLowerCase()}${a.saida ? ` em ${fmtData(a.saida)}` : ""}`)} />
            <Lista titulo="Linhas do PDF que não reconheci" itens={previa.ignoradas} />
          </div>

          <div className="flex flex-wrap gap-2">
            <Botao onClick={confirmar} disabled={aplicando || atualizando} data-testid="confirmar-importacao">
              <Icone nome="check" /> {aplicando ? "Aplicando…" : "Confirmar atualização"}
            </Botao>
            <Botao variante="fantasma" onClick={cancelar} disabled={aplicando}>
              Cancelar
            </Botao>
          </div>
        </div>
      )}

      {historico.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-2 text-sm font-semibold text-neutral-800">Importações anteriores</h3>
          <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-200 text-sm">
            {historico.slice(0, 8).map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{h.arquivo}</span>
                  <span className="text-xs text-neutral-500">
                    {fmtDataHora(h.criado_em)}
                    {h.por ? ` · ${h.por}` : ""}
                    {h.resumo ? ` · ${h.resumo.novos} novos, ${h.resumo.movidos} movidos, ${h.resumo.inativados} saíram` : ""}
                  </span>
                </span>
                <Selo cor={h.status === "aplicada" ? "ok" : h.status === "pendente" ? "alerta" : "neutro"}>{h.status}</Selo>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
