"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "@/lib/frequencia/api";
import { fmtDataHora } from "@/lib/frequencia/datas";
import { ordenarTurmas, rotuloTurma, type Professor, type TurmaAdmin } from "@/lib/frequencia/tipos";
import Icone from "../icones";
import { Aviso, Botao, BotaoEditar, Card, Selo, Spinner, Titulo, Vazio, campo } from "../ui";

/** Máscara de data enquanto digita: "05031985" → "05/03/1985". */
export function mascaraData(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join("/");
}

interface Form {
  id?: string;
  nome: string;
  usuario: string;
  nascimento: string;
  email: string;
  disciplina: string;
  turma_ids: string[];
  ativo: boolean;
}
const VAZIO: Form = { nome: "", usuario: "", nascimento: "", email: "", disciplina: "", turma_ids: [], ativo: true };

export default function Professores({ turmas, onErro }: { turmas: TurmaAdmin[]; onErro: (e: unknown) => void }) {
  const [lista, setLista] = useState<Professor[] | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [criado, setCriado] = useState<{ nome: string; usuario: string } | null>(null);

  const carregar = useCallback(async () => {
    try {
      setLista(await api<Professor[]>("/coord/professores"));
    } catch (e) {
      onErro(e);
    }
  }, [onErro]);
  useEffect(() => {
    carregar();
  }, [carregar]);

  const editando = Boolean(form?.id);
  const turmasAtivas = turmas.filter((t) => t.ativa);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSalvando(true);
    setErro("");
    try {
      if (form.id) {
        await api(`/coord/professores/${form.id}`, {
          method: "PATCH",
          body: {
            nome: form.nome,
            usuario: form.usuario || undefined,
            email: form.email,
            disciplina: form.disciplina,
            ativo: form.ativo,
            turma_ids: form.turma_ids,
            ...(form.nascimento ? { nascimento: form.nascimento } : {}),
          },
        });
        setCriado(null);
      } else {
        const r = await api<{ usuario: string }>("/coord/professores", {
          method: "POST",
          body: { nome: form.nome, usuario: form.usuario || undefined, nascimento: form.nascimento, email: form.email, disciplina: form.disciplina, turma_ids: form.turma_ids },
        });
        setCriado({ nome: form.nome, usuario: r.usuario });
      }
      setForm(null);
      await carregar();
    } catch (e2) {
      setErro(e2 instanceof Error ? e2.message : "Não foi possível salvar.");
    } finally {
      setSalvando(false);
    }
  }

  async function alternarAtivo(p: Professor) {
    const acao = p.ativo ? "desativar" : "reativar";
    if (!window.confirm(`Deseja ${acao} o acesso de ${p.nome}?${p.ativo ? " O histórico de frequência dele(a) é mantido." : ""}`)) return;
    try {
      await api(`/coord/professores/${p.id}`, { method: "PATCH", body: { ativo: !p.ativo } });
      await carregar();
    } catch (e) {
      onErro(e);
    }
  }

  const alternarTurma = (id: string) =>
    setForm((f) => (f ? { ...f, turma_ids: f.turma_ids.includes(id) ? f.turma_ids.filter((x) => x !== id) : [...f.turma_ids, id] } : f));

  return (
    <Card className="p-4 sm:p-5">
      <Titulo
        icone="usuarios"
        acao={
          !form && (
            <Botao onClick={() => { setForm({ ...VAZIO }); setErro(""); setCriado(null); }}><Icone nome="mais" /> Novo professor</Botao>
          )
        }
      >
        Professores
      </Titulo>
      <p className="mt-1 text-sm text-neutral-600">
        O professor entra com o <strong>usuário</strong> e, como <strong>senha</strong>, a <strong>data de nascimento</strong>. Você escolhe quais turmas cada um pode lançar.
      </p>

      {criado && (
        <div className="mt-4">
          <Aviso tipo="sucesso">
            <strong>{criado.nome}</strong> cadastrado(a). Usuário: <code className="rounded bg-white px-1.5 py-0.5 font-bold">{criado.usuario}</code> · senha: a data de nascimento (dd/mm/aaaa).
          </Aviso>
        </div>
      )}

      {form && (
        <form onSubmit={salvar} className="mt-4 space-y-4 rounded-xl border border-genoma-500/30 bg-genoma-50/40 p-4" aria-label={editando ? "Editar professor" : "Novo professor"}>
          <h3 className="font-semibold text-neutral-900">{editando ? "Editar professor" : "Novo professor"}</h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block sm:col-span-1">
              <span className="mb-1.5 block text-sm font-semibold">Nome completo</span>
              <input className={campo} value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required minLength={3} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold">Usuário</span>
              <input className={campo} value={form.usuario} onChange={(e) => setForm({ ...form, usuario: e.target.value })} placeholder={editando ? "" : "automático (ex.: maria.souza)"} autoCapitalize="none" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold">{editando ? "Nova senha (nascimento)" : "Data de nascimento (senha)"}</span>
              <input
                className={campo}
                value={form.nascimento}
                onChange={(e) => setForm({ ...form, nascimento: mascaraData(e.target.value) })}
                placeholder="dd/mm/aaaa"
                inputMode="numeric"
                required={!editando}
              />
              {editando && <span className="mt-1 block text-xs text-neutral-500">Deixe em branco para manter a senha atual.</span>}
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold">Matéria(s)</span>
              <input className={campo} value={form.disciplina} onChange={(e) => setForm({ ...form, disciplina: e.target.value })} placeholder="Ex.: Matemática" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-semibold">E-mail <span className="font-normal text-neutral-500">(só a coordenação vê)</span></span>
              <input className={campo} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="nome@colegiogenoma.com.br" autoCapitalize="none" />
            </label>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Turmas que este professor pode lançar</legend>
            {turmasAtivas.length === 0 ? (
              <p className="text-sm text-neutral-500">Nenhuma turma cadastrada ainda. Importe a lista de alunos primeiro (em “Alunos”).</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {turmasAtivas.map((t) => (
                  <label key={t.id} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${form.turma_ids.includes(t.id) ? "border-genoma-500 bg-white" : "border-neutral-300 bg-white/60"}`}>
                    <input type="checkbox" className="size-4 accent-genoma-500" checked={form.turma_ids.includes(t.id)} onChange={() => alternarTurma(t.id)} />
                    <span>
                      <strong>{t.nome}</strong>
                      <span className="block text-xs text-neutral-500">{rotuloTurma({ nome: "", serie: t.serie, turno: t.turno }).replace(/^ · /, "")}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}
          </fieldset>

          {editando && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-genoma-500" checked={form.ativo} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} />
              Acesso ativo
            </label>
          )}

          {erro && <Aviso tipo="erro">{erro}</Aviso>}
          <div className="flex gap-2">
            <Botao type="submit" disabled={salvando}>
              <Icone nome="salvar" /> {salvando ? "Salvando…" : "Salvar"}
            </Botao>
            <Botao variante="fantasma" onClick={() => setForm(null)}>
              Cancelar
            </Botao>
          </div>
        </form>
      )}

      <div className="mt-4">
        {!lista ? (
          <Spinner />
        ) : lista.length === 0 ? (
          <Vazio>Nenhum professor cadastrado ainda.</Vazio>
        ) : (
          <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-200" data-testid="lista-professores">
            {lista.map((p) => (
              <li key={p.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-x-4 px-4 py-3" data-usuario={p.usuario}>
                <div className="min-w-0 w-full sm:w-auto sm:flex-1">
                  <p className="font-semibold text-neutral-900">
                    {p.nome} {!p.ativo && <Selo>desativado</Selo>}
                  </p>
                  {p.disciplina && <p className="text-xs font-semibold text-genoma-700">{p.disciplina}</p>}
                  <p className="text-xs text-neutral-500">
                    usuário <strong className="text-neutral-700">{p.usuario}</strong> · último acesso {p.ultimo_login ? fmtDataHora(p.ultimo_login) : "nunca"}
                  </p>
                  <p className="mt-1 flex flex-wrap gap-1">
                    {p.turmas.length === 0 ? <span className="text-xs text-laranja-600">sem turmas liberadas</span> : ordenarTurmas(p.turmas).map((t) => <Selo key={t.id} cor="ok">{t.nome}</Selo>)}
                  </p>
                </div>
                <div className="flex w-full gap-2 sm:w-auto">
                  <BotaoEditar
                    aria-label={`Editar ${p.nome}`}
                    onClick={() => {
                      setForm({ id: p.id, nome: p.nome, usuario: p.usuario, nascimento: "", email: p.email ?? "", disciplina: p.disciplina ?? "", turma_ids: p.turmas.map((t) => t.id), ativo: p.ativo });
                      setErro("");
                      setCriado(null);
                    }}
                  />
                  <Botao variante={p.ativo ? "perigo" : "secundario"} className="px-3 py-2" onClick={() => alternarAtivo(p)}>
                    <Icone nome={p.ativo ? "x" : "check"} /> {p.ativo ? "Desativar" : "Reativar"}
                  </Botao>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
