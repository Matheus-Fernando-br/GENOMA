"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/frequencia/api";
import { ordenarTurmas, type Professor, type TurmaAdmin } from "@/lib/frequencia/tipos";
import LancarChamada from "../LancarChamada";
import { Aviso, Card, Spinner, Titulo, Vazio, campo } from "../ui";

export interface PreAgir {
  professorId?: string;
  turmaId?: string;
  data?: string;
}

/** A coordenação escolhe um professor e lança a frequência no lugar dele, informando o motivo. */
export default function AgirComo({ turmas, pre, onErro }: { turmas: TurmaAdmin[]; pre?: PreAgir; onErro: (e: unknown) => void }) {
  const [profs, setProfs] = useState<Professor[] | null>(null);
  const [profId, setProfId] = useState(pre?.professorId ?? "");
  const [busca, setBusca] = useState("");

  useEffect(() => {
    api<Professor[]>("/coord/professores").then((l) => setProfs(l.filter((p) => p.ativo))).catch(onErro);
  }, [onErro]);

  useEffect(() => {
    if (pre?.professorId) setProfId(pre.professorId);
  }, [pre?.professorId]);

  const prof = profs?.find((p) => p.id === profId);
  const areaRef = useRef<HTMLDivElement>(null);
  // ao escolher o professor, desce a tela até a chamada para ficar claro onde continuar
  useEffect(() => {
    if (!prof?.id) return;
    const t = window.setTimeout(() => areaRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    return () => window.clearTimeout(t);
  }, [prof?.id]);
  const turmasDele = useMemo(
    () =>
      ordenarTurmas(
        (prof?.turmas ?? []).map((t) => {
          const a = turmas.find((x) => x.id === t.id);
          return { id: t.id, nome: t.nome, serie: a?.serie, turno: a?.turno, total_alunos: a?.alunos };
        }),
      ),
    [prof, turmas],
  );
  const filtrados = (profs ?? []).filter((p) => !busca.trim() || p.nome.toLowerCase().includes(busca.trim().toLowerCase()));

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <Titulo icone="agir">Agir como professor</Titulo>
        <p className="mt-2 max-w-2xl text-sm text-neutral-600">
          Use quando o professor não conseguiu lançar a frequência. Escolha o professor, a turma e o dia, marque a chamada e <strong>informe o motivo</strong> — ele fica registrado e aparece para a coordenação.
        </p>

        {!profs ? (
          <div className="mt-4">
            <Spinner texto="Carregando professores…" />
          </div>
        ) : profs.length === 0 ? (
          <div className="mt-4">
            <Vazio>Nenhum professor ativo. Cadastre em “Professores”.</Vazio>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {profs.length > 8 && <input className={`${campo} max-w-sm`} placeholder="Buscar professor…" value={busca} onChange={(e) => setBusca(e.target.value)} />}
            <div className="anim-lista flex flex-wrap gap-2" role="radiogroup" aria-label="Professor">
              {filtrados.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={p.id === profId}
                  onClick={() => setProfId(p.id)}
                  className={`btn-hover rounded-xl border px-4 py-2.5 text-left text-sm transition ${
                    p.id === profId ? "border-laranja-500 bg-laranja-50 text-laranja-700" : "border-neutral-300 bg-white text-neutral-700 hover:border-laranja-500/60"
                  }`}
                >
                  <span className="block font-bold">{p.nome}</span>
                  <span className="block text-xs text-neutral-500">{p.turmas.length ? ordenarTurmas(p.turmas).map((t) => turmas.find((x) => x.id === t.id)?.serie || t.nome).join(", ") : "sem turma liberada"}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </Card>

      {prof && (
        <div key={prof.id} ref={areaRef} className="anim-sobe scroll-mt-32 space-y-5">
          <Aviso tipo="alerta">
            Você está agindo como <strong>{prof.nome}</strong>. Tudo o que salvar aqui conta como lançamento dele e fica marcado como feito pela coordenação.
          </Aviso>
          {turmasDele.length === 0 ? (
            <Aviso tipo="erro">Esse professor não tem turma liberada. Libere em “Professores” para poder lançar por ele.</Aviso>
          ) : (
            <LancarChamada turmas={turmasDele} professor={{ id: prof.id, nome: prof.nome }} tratar={onErro} turmaInicial={pre?.turmaId} dataInicial={pre?.data} />
          )}
        </div>
      )}
    </div>
  );
}
