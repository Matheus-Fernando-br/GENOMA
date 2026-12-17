"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/frequencia/api";
import { addDias, diaSemanaCurto, fmtData, hojeBR } from "@/lib/frequencia/datas";
import { irParaCampo } from "@/lib/frequencia/foco";
import { ordenarTurmas, rotuloTurma, type Divergencia, type TurmaAdmin } from "@/lib/frequencia/tipos";
import Icone from "../icones";
import { Aviso, Botao, Card, Selo, Spinner, Titulo, Vazio, campo } from "../ui";
import FichaAluno from "./FichaAluno";
import RegistrosDia from "./RegistrosDia";

const OPCOES = [
  { id: "P", texto: "Presente", classe: "border-genoma-500 text-genoma-700 hover:bg-genoma-50", ativo: "bg-genoma-500 text-white border-genoma-500" },
  { id: "F", texto: "Falta", classe: "border-red-400 text-red-700 hover:bg-red-50", ativo: "bg-red-600 text-white border-red-600" },
  { id: "J", texto: "Justificada", classe: "border-laranja-500 text-laranja-700 hover:bg-laranja-50", ativo: "bg-laranja-500 text-white border-laranja-500" },
] as const;
const TEXTO: Record<string, string> = { P: "Presente", F: "Falta", J: "Falta justificada" };

/** Decisão da coordenação para um aluno/dia. Os registros dos professores não são alterados. */
function Resolver({ d, onFeito, onErro }: { d: Divergencia; onFeito: () => void; onErro: (e: unknown) => void }) {
  const [escolha, setEscolha] = useState<"P" | "F" | "J" | null>(null);
  const [motivo, setMotivo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const motivoRef = useRef<HTMLInputElement>(null);

  async function confirmar() {
    if (!escolha) return;
    if (motivo.trim().length < 5) {
      irParaCampo(motivoRef.current);
      return;
    }
    setSalvando(true);
    try {
      await api("/coord/divergencias/resolver", { method: "POST", body: { aluno_id: d.aluno_id, data: d.data, status: escolha, motivo: motivo.trim() } });
      onFeito();
    } catch (e) {
      onErro(e);
    } finally {
      setSalvando(false);
    }
  }

  async function desfazer() {
    if (!window.confirm("Desfazer a decisão? O dia volta a ficar divergente.")) return;
    try {
      await api("/coord/divergencias/desfazer", { method: "POST", body: { aluno_id: d.aluno_id, data: d.data } });
      onFeito();
    } catch (e) {
      onErro(e);
    }
  }

  if (d.resolucao) {
    return (
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-genoma-50 px-3 py-2.5 text-xs ring-1 ring-genoma-500/20">
        <p className="min-w-0 flex-1 text-genoma-900">
          <Icone nome="check" className="mr-1 inline size-3.5" />
          <strong>Decidido: {TEXTO[d.resolucao.status] ?? d.resolucao.status}</strong>
          {d.resolucao.por && <> por {d.resolucao.por}</>} — “{d.resolucao.motivo}”
        </p>
        <Botao variante="fantasma" className="px-2.5 py-1.5 text-xs" onClick={desfazer}>
          Desfazer
        </Botao>
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-2.5">
      <p className="text-xs font-semibold text-neutral-700">Decisão da coordenação para o dia:</p>
      <div className="grid grid-cols-3 gap-2">
        {OPCOES.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => {
              setEscolha(o.id);
              window.setTimeout(() => motivoRef.current?.focus({ preventScroll: true }), 50);
            }}
            aria-pressed={escolha === o.id}
            className={`btn-hover min-h-11 rounded-lg border px-2 text-sm font-bold ${escolha === o.id ? o.ativo : `bg-white ${o.classe}`}`}
          >
            {o.texto}
          </button>
        ))}
      </div>
      {escolha && (
        <div className="anim-sobe flex flex-col gap-2 sm:flex-row">
          <input
            ref={motivoRef}
            className={`${campo} flex-1`}
            value={motivo}
            maxLength={300}
            onChange={(e) => setMotivo(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && confirmar()}
            placeholder="Motivo da decisão (obrigatório). Ex.: aluno saiu às 9h, estava presente na 1ª aula"
          />
          <Botao onClick={confirmar} disabled={salvando}>
            <Icone nome="check" /> {salvando ? "Salvando…" : `Confirmar: ${TEXTO[escolha]}`}
          </Botao>
        </div>
      )}
    </div>
  );
}

/** Dias em que professores diferentes lançaram resultados diferentes para o mesmo aluno. */
export default function Divergencias({ turmas, onErro }: { turmas: TurmaAdmin[]; onErro: (e: unknown) => void }) {
  const hoje = hojeBR();
  const [de, setDe] = useState(addDias(hoje, -29));
  const [ate, setAte] = useState(hoje);
  const [turma, setTurma] = useState("");
  const [verResolvidas, setVerResolvidas] = useState(false);
  const [itens, setItens] = useState<Divergencia[] | null>(null);
  const [ficha, setFicha] = useState<{ id: string; nome: string } | null>(null);
  const ativas = ordenarTurmas(turmas.filter((t) => t.ativa));

  const carregar = useCallback(async () => {
    if (de > ate) return;
    try {
      const r = await api<{ itens: Divergencia[] }>(`/coord/divergencias?de=${de}&ate=${ate}${turma ? `&turma_id=${turma}` : ""}`);
      setItens(r.itens);
    } catch (e) {
      onErro(e);
      setItens([]);
    }
  }, [de, ate, turma, onErro]);
  useEffect(() => {
    setItens(null);
    carregar();
  }, [carregar]);

  const pendentes = (itens ?? []).filter((i) => !i.resolucao).length;
  const visiveis = (itens ?? []).filter((i) => verResolvidas || !i.resolucao);
  const porDia = new Map<string, Divergencia[]>();
  for (const d of visiveis) porDia.set(d.data, [...(porDia.get(d.data) ?? []), d]);

  return (
    <Card className="p-4 sm:p-5">
      <Titulo icone="alerta">Divergências</Titulo>
      <p className="mt-1 text-sm text-neutral-600">
        Dias em que o mesmo aluno recebeu presença de um professor e falta de outro. Enquanto não houver decisão, o aluno aparece como <strong>não lançado</strong> nos relatórios. Ao decidir, o relatório passa a usar o status escolhido; o registro de cada professor <strong>nunca é apagado</strong>.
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
                {rotuloTurma(t)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="mt-3 flex items-center gap-2 text-sm text-neutral-600">
        <input type="checkbox" className="size-4 accent-genoma-500" checked={verResolvidas} onChange={(e) => setVerResolvidas(e.target.checked)} />
        Mostrar também as já decididas
      </label>

      <div className="mt-5">
        {de > ate ? (
          <Aviso tipo="alerta">A data inicial precisa ser anterior à final.</Aviso>
        ) : itens === null ? (
          <Spinner texto="Procurando divergências…" />
        ) : visiveis.length === 0 ? (
          <Vazio>{pendentes === 0 && itens.length === 0 ? "Nenhuma divergência no período. Todos os professores concordaram." : "Nenhuma divergência pendente. 🎉"}</Vazio>
        ) : (
          <div className="space-y-5">
            <p className="text-sm text-neutral-600">
              <strong>{pendentes}</strong> pendente{pendentes === 1 ? "" : "s"}
              {itens.length - pendentes > 0 && <> · {itens.length - pendentes} já decidida{itens.length - pendentes === 1 ? "" : "s"}</>}
            </p>
            {[...porDia.entries()].map(([data, lista]) => (
              <section key={data}>
                <h3 className="mb-2 flex items-center gap-2 text-xs font-bold tracking-widest text-genoma-700 uppercase">
                  <Icone nome="calendario" className="size-4" /> {diaSemanaCurto(data)} {fmtData(data)}
                </h3>
                <ul className="anim-lista space-y-2">
                  {lista.map((d) => (
                    <li key={d.aluno_id + d.data} className={`rounded-xl border p-3 ${d.resolucao ? "border-neutral-200 bg-white" : "border-laranja-500/30 bg-laranja-50/40"}`}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-neutral-900">
                          {d.aluno} <span className="text-xs font-normal text-neutral-500">· turma {d.turma ?? "—"}</span> {!d.resolucao && <Selo cor="alerta">pendente</Selo>}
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
                      <Resolver d={d} onFeito={carregar} onErro={onErro} />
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
