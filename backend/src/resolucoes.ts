import type { Db } from "./db.ts";

export interface Resolucao {
  status: "P" | "F" | "J";
  motivo: string;
  por: string | null;
  em: string;
}

/** Resoluções da coordenação no período, indexadas por "aluno_id|data". */
export async function carregarResolucoes(db: Db, de: string, ate: string): Promise<Map<string, Resolucao>> {
  const rows = await db.query<{ aluno_id: string; data: string; status: "P" | "F" | "J"; motivo: string; por: string | null; em: string }>(
    `select r.aluno_id, r.data, r.status::text as status, r.motivo, u.nome as por, r.criado_em::text as em
       from resolucoes_dia r left join usuarios u on u.id = r.resolvido_por
      where r.data between $1 and $2`,
    [de, ate],
  );
  return new Map(rows.map((r) => [`${r.aluno_id}|${r.data}`, { status: r.status, motivo: r.motivo, por: r.por, em: r.em }]));
}
