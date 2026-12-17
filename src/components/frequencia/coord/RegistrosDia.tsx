import { fmtHora } from "@/lib/frequencia/datas";
import type { RegistroDia } from "@/lib/frequencia/tipos";
import { Selo } from "../ui";

const TEXTO: Record<string, { texto: string; cor: "ok" | "erro" | "alerta" }> = {
  P: { texto: "Presente", cor: "ok" },
  F: { texto: "Falta", cor: "erro" },
  J: { texto: "Justificada", cor: "alerta" },
};

/** Quem registrou o quê: professor, matéria, resultado e hora do lançamento. */
export default function RegistrosDia({ registros }: { registros: RegistroDia[] }) {
  return (
    <ul className="mt-2 w-full space-y-1.5 rounded-lg bg-white/70 p-2.5 ring-1 ring-neutral-200">
      {registros.map((r, i) => {
        const t = TEXTO[r.status] ?? { texto: r.status, cor: "ok" as const };
        return (
          <li key={i} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <Selo cor={t.cor}>{t.texto}</Selo>
            <span className="font-semibold text-neutral-800">{r.professor}</span>
            {r.disciplina && <span className="text-neutral-500">({r.disciplina})</span>}
            <span className="text-neutral-500">· turma {r.turma} · às {fmtHora(r.hora)}</span>
            {r.por_coordenacao && <span className="text-laranja-700">· lançado pela coordenação</span>}
            {r.observacao && <span className="text-neutral-600">· “{r.observacao}”</span>}
          </li>
        );
      })}
    </ul>
  );
}
