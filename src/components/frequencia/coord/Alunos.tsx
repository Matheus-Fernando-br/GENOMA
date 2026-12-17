"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "@/lib/frequencia/api";
import { fmtData } from "@/lib/frequencia/datas";
import { rotuloTurma, type AlunoAdmin, type TurmaAdmin } from "@/lib/frequencia/tipos";
import FichaAluno from "./FichaAluno";
import Icone from "../icones";
import { Aviso, Botao, BotaoEditar, Card, Modal, Selo, Spinner, Titulo, Vazio, campo } from "../ui";

const POR_PAGINA = 50;

export default function Alunos({ turmas, versao, onMudou, onErro }: { turmas: TurmaAdmin[]; versao: number; onMudou: () => void; onErro: (e: unknown) => void }) {
  const [ficha, setFicha] = useState<{ id: string; nome: string } | null>(null);
  const [turmaId, setTurmaId] = useState("");
  const [busca, setBusca] = useState("");
  const [buscaAplicada, setBuscaAplicada] = useState("");
  const [situacao, setSituacao] = useState<"ativos" | "inativos" | "todos">("ativos");
  const [pagina, setPagina] = useState(0);
  const [dados, setDados] = useState<{ total: number; itens: AlunoAdmin[] } | null>(null);
  const [novo, setNovo] = useState<{ nome: string; matricula: string; turma_id: string } | null>(null);
  const [erro, setErro] = useState("");
  const [edicao, setEdicao] = useState<{ aluno: AlunoAdmin; nome: string; matricula: string; turma_id: string; ativo: boolean } | null>(null);
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);
  const [erroEdicao, setErroEdicao] = useState("");

  const carregar = useCallback(async () => {
    const q = new URLSearchParams({ situacao, limite: String(POR_PAGINA), pagina: String(pagina) });
    if (turmaId) q.set("turma_id", turmaId);
    if (buscaAplicada) q.set("busca", buscaAplicada);
    try {
      setDados(await api(`/coord/alunos?${q}`));
    } catch (e) {
      onErro(e);
    }
  }, [situacao, pagina, turmaId, buscaAplicada, onErro]);

  // `versao` muda quando uma importação é aplicada: recarrega a lista
  useEffect(() => {
    carregar();
  }, [carregar, versao]);

  async function salvarEdicao(e: FormEvent) {
    e.preventDefault();
    if (!edicao) return;
    const { aluno: a } = edicao;
    const corpo: Record<string, unknown> = {};
    if (edicao.nome.trim() !== a.nome) corpo.nome = edicao.nome.trim();
    if (edicao.matricula.trim() !== (a.matricula ?? "")) corpo.matricula = edicao.matricula.trim() || null;
    if (edicao.turma_id && edicao.turma_id !== a.turma_id) corpo.turma_id = edicao.turma_id;
    if (edicao.ativo !== a.ativo) corpo.ativo = edicao.ativo;
    if (Object.keys(corpo).length === 0) return setEdicao(null);
    setSalvandoEdicao(true);
    setErroEdicao("");
    try {
      await api(`/coord/alunos/${a.id}`, { method: "PATCH", body: corpo });
      setEdicao(null);
      await carregar();
      onMudou();
    } catch (e2) {
      setErroEdicao(e2 instanceof Error ? e2.message : "Não foi possível salvar.");
    } finally {
      setSalvandoEdicao(false);
    }
  }

  async function adicionar(e: FormEvent) {
    e.preventDefault();
    if (!novo) return;
    setErro("");
    try {
      await api("/coord/alunos", { method: "POST", body: { nome: novo.nome, matricula: novo.matricula || undefined, turma_id: novo.turma_id } });
      setNovo(null);
      await carregar();
      onMudou();
    } catch (e2) {
      setErro(e2 instanceof Error ? e2.message : "Não foi possível cadastrar.");
    }
  }

  const paginas = dados ? Math.ceil(dados.total / POR_PAGINA) : 0;
  const turmasAtivas = turmas.filter((t) => t.ativa);

  return (
    <>
    <Card className="p-4 sm:p-5">
      <Titulo icone="alunos" acao={!novo && <Botao variante="secundario" onClick={() => setNovo({ nome: "", matricula: "", turma_id: turmaId || turmasAtivas[0]?.id || "" })} disabled={turmasAtivas.length === 0}><Icone nome="mais" /> Adicionar aluno</Botao>}>
        Alunos
      </Titulo>
      <p className="mt-1 text-sm text-neutral-600">Clique em um aluno para ver a frequência dele e emitir o relatório; use “Editar” para mudar nome, matrícula, turma ou situação. Quem sai da escola ou da lista fica <strong>inativo</strong> e a frequência dele continua guardada.</p>

      {novo && (
        <form onSubmit={adicionar} className="mt-4 grid gap-3 rounded-xl border border-genoma-500/30 bg-genoma-50/40 p-4 sm:grid-cols-[2fr_1fr_1fr_auto]" aria-label="Novo aluno">
          <input className={campo} placeholder="Nome completo" value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} required minLength={3} />
          <input className={campo} placeholder="Matrícula (opcional)" value={novo.matricula} onChange={(e) => setNovo({ ...novo, matricula: e.target.value })} />
          <select className={campo} value={novo.turma_id} onChange={(e) => setNovo({ ...novo, turma_id: e.target.value })} required aria-label="Turma">
            {turmasAtivas.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <Botao type="submit">Salvar</Botao>
            <Botao variante="fantasma" onClick={() => setNovo(null)}>
              Cancelar
            </Botao>
          </div>
          {erro && <div className="sm:col-span-4"><Aviso tipo="erro">{erro}</Aviso></div>}
        </form>
      )}

      <form
        className="mt-4 grid gap-2 sm:grid-cols-[1fr_1fr_auto_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          setPagina(0);
          setBuscaAplicada(busca.trim());
        }}
      >
        <select className={campo} value={turmaId} onChange={(e) => { setTurmaId(e.target.value); setPagina(0); }} aria-label="Filtrar por turma">
          <option value="">Todas as turmas</option>
          {turmas.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nome} — {rotuloTurma({ nome: "", serie: t.serie, turno: t.turno }).replace(/^ · /, "")}
            </option>
          ))}
        </select>
        <input className={campo} placeholder="Buscar por nome" value={busca} onChange={(e) => setBusca(e.target.value)} aria-label="Buscar aluno" />
        <select className={campo} value={situacao} onChange={(e) => { setSituacao(e.target.value as typeof situacao); setPagina(0); }} aria-label="Situação">
          <option value="ativos">Ativos</option>
          <option value="inativos">Inativos</option>
          <option value="todos">Todos</option>
        </select>
        <Botao type="submit" variante="secundario">
          <Icone nome="buscar" /> Buscar
        </Botao>
      </form>

      <div className="mt-4">
        {!dados ? (
          <Spinner />
        ) : dados.itens.length === 0 ? (
          <Vazio>Nenhum aluno encontrado. {turmas.length === 0 && "Importe o PDF com a lista de alunos logo abaixo."}</Vazio>
        ) : (
          <>
            <p className="mb-2 text-xs text-neutral-500">{dados.total} aluno(s)</p>
            <ul className="space-y-2 md:hidden" data-testid="lista-alunos-mobile">
              {dados.itens.map((a) => (
                <li key={a.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setFicha({ id: a.id, nome: a.nome })}
                    onKeyDown={(e) => e.key === "Enter" && setFicha({ id: a.id, nome: a.nome })}
                    className={`rounded-xl border border-neutral-200 p-3 active:bg-genoma-50 ${a.ativo ? "bg-white" : "bg-neutral-50 text-neutral-500"}`}
                  >
                    <p className="font-semibold">{a.nome}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-600">
                      <span>Turma {a.turma ?? "—"}</span>
                      <span>Mat. {a.matricula ?? "—"}</span>
                      {a.ativo ? <Selo cor="ok">ativo</Selo> : <Selo>saiu {a.saida_em ? fmtData(a.saida_em) : ""}</Selo>}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
                      <span className="text-xs font-semibold text-genoma-700">Toque para ver a frequência</span>
                      <BotaoEditar onClick={() => setEdicao({ aluno: a, nome: a.nome, matricula: a.matricula ?? "", turma_id: a.turma_id ?? "", ativo: a.ativo })} aria-label={`Editar ${a.nome}`} className="px-3.5 py-2" />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto rounded-xl border border-neutral-200 md:block">
              <table className="w-full text-sm" data-testid="tabela-alunos">
                <thead className="bg-neutral-50 text-left text-xs font-semibold tracking-wide text-neutral-500 uppercase">
                  <tr>
                    <th className="px-3 py-2">Matrícula</th>
                    <th className="px-3 py-2">Nome</th>
                    <th className="px-3 py-2">Turma</th>
                    <th className="px-3 py-2">Situação</th>
                    <th className="px-3 py-2 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {dados.itens.map((a) => (
                    <tr
                      key={a.id}
                      onClick={() => setFicha({ id: a.id, nome: a.nome })}
                      title="Ver a frequência deste aluno"
                      className={`group cursor-pointer transition-colors hover:bg-genoma-50 hover:shadow-[inset_3px_0_0_var(--color-genoma-500)] ${a.ativo ? "" : "bg-neutral-50 text-neutral-500"}`}
                    >
                      <td className="px-3 py-2 tabular-nums">{a.matricula ?? "—"}</td>
                      <td className="px-3 py-2 font-medium">{a.nome} <span className="ml-1 text-xs font-semibold text-genoma-700 opacity-0 transition-opacity group-hover:opacity-100">ver ›</span></td>
                      <td className="px-3 py-2 tabular-nums">{a.turma ?? "—"}</td>
                      <td className="px-3 py-2">{a.ativo ? <Selo cor="ok">ativo</Selo> : <Selo>saiu {a.saida_em ? fmtData(a.saida_em) : ""}</Selo>}</td>
                      <td className="px-3 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                        <BotaoEditar onClick={() => setEdicao({ aluno: a, nome: a.nome, matricula: a.matricula ?? "", turma_id: a.turma_id ?? "", ativo: a.ativo })} aria-label={`Editar ${a.nome}`} className="px-3 py-1.5 text-xs" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {paginas > 1 && (
              <div className="mt-3 flex items-center justify-between text-sm">
                <Botao variante="fantasma" disabled={pagina === 0} onClick={() => setPagina((p) => p - 1)}>
                  ‹ Anterior
                </Botao>
                <span className="text-neutral-500">
                  Página {pagina + 1} de {paginas}
                </span>
                <Botao variante="fantasma" disabled={pagina + 1 >= paginas} onClick={() => setPagina((p) => p + 1)}>
                  Próxima ›
                </Botao>
              </div>
            )}
          </>
        )}
      </div>
    </Card>
    <Modal aberto={Boolean(edicao)} onFechar={() => { setEdicao(null); setErroEdicao(""); }} titulo="Editar aluno" largura="max-w-lg">
      {edicao && (
        <form onSubmit={salvarEdicao} className="space-y-4 p-5">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-neutral-800">Nome</span>
            <input className={campo} value={edicao.nome} onChange={(e) => setEdicao({ ...edicao, nome: e.target.value })} required minLength={3} maxLength={120} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-neutral-800">Matrícula</span>
              <input className={campo} value={edicao.matricula} onChange={(e) => setEdicao({ ...edicao, matricula: e.target.value })} placeholder="Opcional" maxLength={30} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold text-neutral-800">Turma</span>
              <select className={campo} value={edicao.turma_id} onChange={(e) => setEdicao({ ...edicao, turma_id: e.target.value })}>
                {edicao.turma_id === "" && <option value="">—</option>}
                {turmasAtivas.map((t) => (
                  <option key={t.id} value={t.id}>
                    {rotuloTurma(t)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {edicao.turma_id !== (edicao.aluno.turma_id ?? "") && <Aviso>Ao mudar de turma, a frequência já lançada continua guardada na turma de antes.</Aviso>}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200 p-3">
            <div>
              <p className="text-sm font-semibold text-neutral-800">{edicao.ativo ? "Aluno ativo" : "Aluno inativo"}</p>
              <p className="text-xs text-neutral-500">{edicao.ativo ? "Aparece nas chamadas dos professores." : "Não aparece nas chamadas. O histórico continua guardado."}</p>
            </div>
            <Botao variante={edicao.ativo ? "perigo" : "secundario"} onClick={() => setEdicao({ ...edicao, ativo: !edicao.ativo })}>
              <Icone nome={edicao.ativo ? "x" : "check"} /> {edicao.ativo ? "Desativar" : "Reativar"}
            </Botao>
          </div>
          {erroEdicao && <Aviso tipo="erro">{erroEdicao}</Aviso>}
          <div className="flex justify-end gap-2 border-t border-neutral-100 pt-4">
            <Botao variante="fantasma" onClick={() => { setEdicao(null); setErroEdicao(""); }}>
              Cancelar
            </Botao>
            <Botao type="submit" disabled={salvandoEdicao || edicao.nome.trim().length < 3}>
              <Icone nome="salvar" /> {salvandoEdicao ? "Salvando…" : "Salvar"}
            </Botao>
          </div>
        </form>
      )}
    </Modal>
    <FichaAluno alunoId={ficha?.id ?? null} nome={ficha?.nome ?? ""} onFechar={() => setFicha(null)} onErro={onErro} />
    </>
  );
}
