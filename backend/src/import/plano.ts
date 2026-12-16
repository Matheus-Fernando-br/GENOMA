import type { Queryable } from "../db.ts";
import { anoLetivo, hojeBR } from "../dates.ts";
import { norm } from "../text.ts";
import type { ParseResult } from "./parse.ts";

/*
 * Compara a lista do PDF com o que já está no banco e decide o que fazer com cada aluno.
 * NADA é apagado: quem sai da lista fica inativo, com toda a frequência guardada.
 *
 *   novo        → não existe no banco: é cadastrado
 *   mantido     → já está na mesma turma: nada muda
 *   movido      → estava em outra turma: troca a turma atual (o histórico fica na turma da época)
 *   reativado   → estava inativo e voltou à lista
 *   inativado   → ativo no banco e ausente da lista (só dentro do escopo escolhido)
 */

/** "turmas_do_pdf": só inativa quem estava nas turmas que aparecem no PDF.
 *  "escola_toda":   inativa todo aluno ativo que não está no PDF (use só com a lista completa). */
export type Escopo = "turmas_do_pdf" | "escola_toda";

interface AlunoDb {
  id: string;
  nome: string;
  nome_norm: string;
  matricula: string | null;
  turma_id: string | null;
  turma_norm: string | null;
  turma_nome: string | null;
  ativo: boolean;
}

export interface Item {
  id?: string;
  nome: string;
  turma: string;
  de?: string | null;
}

export interface Plano {
  escopo: Escopo;
  totalNoPdf: number;
  turmasNovas: string[];
  novos: Array<{ nome: string; turma: string; matricula?: string }>;
  mantidos: number;
  movidos: Item[];
  reativados: Item[];
  inativados: Item[];
  matriculasAtualizadas: number;
  /** alunos que o PDF marca como cancelados/transferidos e que estavam ativos: passam a inativos */
  saidos: Array<{ id: string; nome: string; turma: string; situacao: string; saida?: string }>;
  /** cancelados/transferidos que nem existiam no banco: não são cadastrados */
  ignoradosSaidos: number;
  anoLetivo: number;
  /** operações internas, usadas só ao aplicar */
  _ops: {
    atualizarMatricula: Array<{ id: string; matricula: string }>;
    mover: Array<{ id: string; turmaNorm: string }>;
    reativar: Array<{ id: string; turmaNorm: string }>;
    inativar: Array<{ id: string; saida?: string }>;
    criar: Array<{ nome: string; turmaNorm: string; matricula?: string }>;
    turmas: Array<{ nome: string; norm: string }>;
    metaTurmas: Array<{ norm: string; curso?: string; serie?: string; turno?: string }>;
  };
}

export type ResumoPlano = Omit<Plano, "_ops" | "novos" | "movidos" | "reativados" | "inativados" | "saidos"> & {
  novos: number;
  movidos: number;
  reativados: number;
  /** ausentes da lista (e, no fim, quem o PDF marca como cancelado/transferido) */
  inativados: number;
  saidos: number;
};

export function resumir(p: Plano): ResumoPlano {
  const { _ops, novos, movidos, reativados, inativados, saidos, ...resto } = p;
  void _ops;
  return {
    ...resto,
    novos: novos.length,
    movidos: movidos.length,
    reativados: reativados.length,
    saidos: saidos.length,
    inativados: inativados.length + saidos.length,
  };
}

export async function montarPlano(q: Queryable, lido: Pick<ParseResult, "turmas" | "anoLetivo">, escopo: Escopo): Promise<Plano> {
  const turmasPdf = lido.turmas;
  const turmasDb = await q.query<{ nome_norm: string }>("select nome_norm from turmas");
  const turmasExistentes = new Set(turmasDb.map((t) => t.nome_norm));

  const alunos = await q.query<AlunoDb>(
    `select a.id, a.nome, a.nome_norm, a.matricula, a.turma_id, a.ativo,
            t.nome_norm as turma_norm, t.nome as turma_nome
       from alunos a left join turmas t on t.id = a.turma_id`,
  );
  const porMatricula = new Map<string, AlunoDb>();
  const porNome = new Map<string, AlunoDb[]>();
  for (const a of alunos) {
    if (a.matricula) porMatricula.set(a.matricula, a);
    const lista = porNome.get(a.nome_norm) ?? [];
    lista.push(a);
    porNome.set(a.nome_norm, lista);
  }

  const plano: Plano = {
    escopo,
    totalNoPdf: 0,
    turmasNovas: [],
    novos: [],
    mantidos: 0,
    movidos: [],
    reativados: [],
    inativados: [],
    matriculasAtualizadas: 0,
    saidos: [],
    ignoradosSaidos: 0,
    anoLetivo: lido.anoLetivo ?? anoLetivo(hojeBR()),
    _ops: { atualizarMatricula: [], mover: [], reativar: [], inativar: [], criar: [], turmas: [], metaTurmas: [] },
  };

  const usados = new Set<string>();
  const matriculasEmUso = new Set(porMatricula.keys());
  const turmasDoPdf = new Set<string>();

  for (const t of turmasPdf) {
    const turmaNorm = norm(t.nome);
    turmasDoPdf.add(turmaNorm);
    if (!turmasExistentes.has(turmaNorm) && !plano._ops.turmas.some((x) => x.norm === turmaNorm)) {
      plano._ops.turmas.push({ nome: t.nome, norm: turmaNorm });
      plano.turmasNovas.push(t.nome);
    }
    plano._ops.metaTurmas.push({ norm: turmaNorm, curso: t.curso, serie: t.serie, turno: t.turno });

    for (const a of t.alunos) {
      plano.totalNoPdf += 1;

      // 1) pela matrícula; 2) pelo nome (preferindo quem já está nesta turma e ativo)
      let achado: AlunoDb | undefined = a.matricula ? porMatricula.get(a.matricula) : undefined;
      if (achado && usados.has(achado.id)) achado = undefined;
      if (!achado) {
        const candidatos = (porNome.get(norm(a.nome)) ?? []).filter((c) => !usados.has(c.id));
        achado =
          candidatos.find((c) => c.ativo && c.turma_norm === turmaNorm) ??
          candidatos.find((c) => c.ativo) ??
          candidatos[0];
      }

      // O PDF marca o aluno como cancelado/transferido: ele saiu da escola.
      if (a.situacao) {
        if (achado) {
          usados.add(achado.id);
          if (achado.ativo) {
            plano.saidos.push({ id: achado.id, nome: achado.nome, turma: t.nome, situacao: a.situacao, saida: a.saida });
            plano._ops.inativar.push({ id: achado.id, saida: a.saida });
          }
        } else {
          plano.ignoradosSaidos += 1; // nunca esteve no sistema novo: não há o que cadastrar
        }
        continue;
      }

      if (!achado) {
        plano.novos.push({ nome: a.nome, turma: t.nome, matricula: a.matricula });
        plano._ops.criar.push({ nome: a.nome, turmaNorm, matricula: a.matricula });
        if (a.matricula) matriculasEmUso.add(a.matricula);
        continue;
      }

      usados.add(achado.id);
      const mudouTurma = achado.turma_norm !== turmaNorm;
      if (!achado.ativo) {
        plano.reativados.push({ id: achado.id, nome: achado.nome, turma: t.nome, de: achado.turma_nome });
        plano._ops.reativar.push({ id: achado.id, turmaNorm });
      } else if (mudouTurma) {
        plano.movidos.push({ id: achado.id, nome: achado.nome, turma: t.nome, de: achado.turma_nome });
        plano._ops.mover.push({ id: achado.id, turmaNorm });
      } else {
        plano.mantidos += 1;
      }

      if (a.matricula && achado.matricula !== a.matricula && !matriculasEmUso.has(a.matricula)) {
        plano._ops.atualizarMatricula.push({ id: achado.id, matricula: a.matricula });
        matriculasEmUso.add(a.matricula);
        plano.matriculasAtualizadas += 1;
      }
    }
  }

  for (const a of alunos) {
    if (!a.ativo || usados.has(a.id)) continue;
    const noEscopo = escopo === "escola_toda" || (a.turma_norm !== null && turmasDoPdf.has(a.turma_norm));
    if (!noEscopo) continue;
    plano.inativados.push({ id: a.id, nome: a.nome, turma: a.turma_nome ?? "—" });
    plano._ops.inativar.push({ id: a.id });
  }
  return plano;
}

export interface Aplicado {
  turmasCriadas: number;
  criados: number;
  movidos: number;
  reativados: number;
  inativados: number;
  matriculasAtualizadas: number;
}

/** Aplica o plano. Deve rodar dentro de uma transação. */
export async function aplicarPlano(q: Queryable, plano: Plano): Promise<Aplicado> {
  const hoje = hojeBR();
  const o = plano._ops;

  for (const t of o.turmas) {
    await q.query("insert into turmas (nome, nome_norm, ano_letivo) values ($1, $2, $3) on conflict (nome_norm) do nothing", [t.nome, t.norm, plano.anoLetivo]);
  }
  // série, turno e curso vindos do PDF (só preenche o que o PDF informa)
  for (const m of o.metaTurmas) {
    await q.query(
      "update turmas set curso = coalesce($2, curso), serie = coalesce($3, serie), turno = coalesce($4, turno) where nome_norm = $1",
      [m.norm, m.curso ?? null, m.serie ?? null, m.turno ?? null],
    );
  }
  const turmaId = async (n: string) => (await q.query<{ id: string }>("select id from turmas where nome_norm = $1", [n]))[0].id;

  for (const c of o.criar) {
    await q.query(
      "insert into alunos (nome, nome_norm, matricula, turma_id, entrada_em) values ($1, $2, $3, $4, $5)",
      [c.nome, norm(c.nome), c.matricula ?? null, await turmaId(c.turmaNorm), hoje],
    );
  }
  for (const m of o.mover) {
    await q.query("update alunos set turma_id = $2, atualizado_em = now() where id = $1", [m.id, await turmaId(m.turmaNorm)]);
  }
  for (const r of o.reativar) {
    await q.query("update alunos set turma_id = $2, ativo = true, saida_em = null, atualizado_em = now() where id = $1", [r.id, await turmaId(r.turmaNorm)]);
  }
  for (const i of o.inativar) {
    await q.query("update alunos set ativo = false, saida_em = $2, atualizado_em = now() where id = $1", [i.id, i.saida ?? hoje]);
  }
  for (const m of o.atualizarMatricula) {
    await q.query("update alunos set matricula = $2, atualizado_em = now() where id = $1", [m.id, m.matricula]);
  }

  return {
    turmasCriadas: o.turmas.length,
    criados: o.criar.length,
    movidos: o.mover.length,
    reativados: o.reativar.length,
    inativados: o.inativar.length,
    matriculasAtualizadas: o.atualizarMatricula.length,
  };
}
