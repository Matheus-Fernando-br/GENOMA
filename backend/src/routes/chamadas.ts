import { carregarResolucoes } from "../resolucoes.ts";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { exigir, type Contexto } from "../app.ts";
import { fimDeSemana, hojeBR, isISODate, semanaUtil } from "../dates.ts";
import { bad, forbidden, notFound } from "../errors.ts";

const Status = z.enum(["P", "F", "J"]);
const Data = z.string().refine(isISODate, "Data inválida.");
const Uuid = z.string().uuid("Identificador inválido.");

const Salvar = z.object({
  turma_id: Uuid,
  data: Data,
  presencas: z.array(z.object({ aluno_id: Uuid, status: Status, observacao: z.string().max(200).nullish() })).max(200),
  /** Só a coordenação: lança em nome deste professor, informando o motivo. */
  professor_id: Uuid.optional(),
  motivo: z.string().trim().max(300).optional(),
});

type Cel = "P" | "F" | "J" | "*" | null;

/** Resume os status de um aluno no dia (vários professores podem ter lançado): igual → o status; diferente → "*". */
export function celula(status: string[]): Cel {
  const s = new Set(status);
  if (s.size === 0) return null;
  if (s.size === 1) return [...s][0] as Cel;
  return "*";
}

export function rotasChamadas(app: FastifyInstance, ctx: Contexto) {
  /** Verifica se o usuário pode mexer na turma: coordenação sempre; professor só nas turmas liberadas. */
  async function podeVer(sessao: { id: string; tipo: string }, turmaId: string) {
    if (sessao.tipo === "coordenacao") return;
    const [x] = await ctx.db.query("select 1 as ok from professor_turmas where usuario_id = $1 and turma_id = $2", [sessao.id, turmaId]);
    if (!x) throw forbidden("Esta turma não está liberada para você. Fale com a coordenação.");
  }

  /** Professor da chamada: o próprio usuário, ou (coordenação) o professor escolhido, que precisa ter a turma liberada. */
  async function professorAlvo(sessao: { id: string; tipo: string }, turmaId: string, professorId?: string) {
    if (sessao.tipo === "professor") return { id: sessao.id, agindo: false };
    if (!professorId) throw bad("Escolha o professor em nome de quem a frequência será lançada.");
    const [p] = await ctx.db.query<{ id: string }>("select id from usuarios where id = $1 and tipo = 'professor'", [professorId]);
    if (!p) throw notFound("Professor não encontrado.");
    const [x] = await ctx.db.query("select 1 as ok from professor_turmas where usuario_id = $1 and turma_id = $2", [professorId, turmaId]);
    if (!x) throw bad("Esta turma não está liberada para esse professor. Libere em Professores.");
    return { id: p.id, agindo: true };
  }

  async function semAula(data: string): Promise<{ motivo: string } | null> {
    if (fimDeSemana(data)) return { motivo: "Fim de semana" };
    const [d] = await ctx.db.query<{ motivo: string }>("select motivo from dias_sem_aula where data = $1", [data]);
    return d ?? null;
  }

  // Turmas do professor (a coordenação vê todas).
  app.get("/turmas", { preHandler: exigir(ctx) }, async (req) => {
    const s = req.sessao!;
    return ctx.db.query(
      s.tipo === "coordenacao"
        ? `select t.id, t.nome, t.serie, t.turno, (select count(*)::int from alunos a where a.turma_id = t.id and a.ativo) as total_alunos
             from turmas t where t.ativa order by t.nome_norm`
        : `select t.id, t.nome, t.serie, t.turno, (select count(*)::int from alunos a where a.turma_id = t.id and a.ativo) as total_alunos
             from turmas t join professor_turmas pt on pt.turma_id = t.id
            where pt.usuario_id = $1 and t.ativa order by t.nome_norm`,
      s.tipo === "coordenacao" ? [] : [s.id],
    );
  });

  // Lista de chamada do professor para a turma e o dia.
  app.get("/chamadas", { preHandler: exigir(ctx, "professor", "coordenacao") }, async (req) => {
    const q = z.object({ turma_id: Uuid, data: Data, professor_id: Uuid.optional() }).parse(req.query);
    await podeVer(req.sessao!, q.turma_id);
    const alvo = await professorAlvo(req.sessao!, q.turma_id, q.professor_id);
    if (q.data > hojeBR()) throw bad("Não é possível lançar frequência de uma data futura.");

    const [turma] = await ctx.db.query<{ id: string; nome: string; serie: string | null; turno: string | null }>("select id, nome, serie, turno from turmas where id = $1", [q.turma_id]);
    if (!turma) throw notFound("Turma não encontrada.");

    const [chamada] = await ctx.db.query<{ id: string; atualizada_em: string; lancada_por_nome: string | null; motivo_coord: string | null }>(
      `select c.id, c.atualizada_em, c.motivo_coord, cu.nome as lancada_por_nome
         from chamadas c left join usuarios cu on cu.id = c.lancada_por
        where c.turma_id = $1 and c.data = $2 and c.professor_id = $3`,
      [q.turma_id, q.data, alvo.id],
    );

    // alunos ativos da turma + quem já tem registro nesta chamada (mesmo que tenha saído depois)
    const alunos = await ctx.db.query<{ id: string; nome: string; status: string | null; observacao: string | null; ativo: boolean }>(
      `select a.id, a.nome, a.ativo, p.status, p.observacao
         from alunos a
         left join presencas p on p.aluno_id = a.id and p.chamada_id = $2
        where (a.turma_id = $1 and a.ativo) or p.aluno_id is not null
        order by a.nome_norm`,
      [q.turma_id, chamada?.id ?? null],
    );

    const outras = await ctx.db.query(
      `select u.nome as professor, c.atualizada_em
         from chamadas c join usuarios u on u.id = c.professor_id
        where c.turma_id = $1 and c.data = $2 and c.professor_id <> $3
        order by c.atualizada_em`,
      [q.turma_id, q.data, alvo.id],
    );
    const [prof] = await ctx.db.query<{ id: string; nome: string }>("select id, nome from usuarios where id = $1", [alvo.id]);

    return {
      professor: alvo.agindo ? prof : null,
      lancada_por_coordenacao: chamada?.lancada_por_nome ? { nome: chamada.lancada_por_nome, motivo: chamada.motivo_coord } : null,
      turma,
      data: q.data,
      sem_aula: await semAula(q.data),
      lancada: Boolean(chamada),
      atualizada_em: chamada?.atualizada_em ?? null,
      alunos,
      outras_chamadas: outras,
    };
  });

  // Salva (ou corrige) a chamada. Nunca apaga registros antigos: só grava por cima.
  app.put("/chamadas", { preHandler: exigir(ctx, "professor", "coordenacao") }, async (req) => {
    const body = Salvar.parse(req.body);
    await podeVer(req.sessao!, body.turma_id);
    const alvo = await professorAlvo(req.sessao!, body.turma_id, body.professor_id);
    const motivo = (body.motivo ?? "").trim();
    if (alvo.agindo && motivo.length < 5) throw bad("Informe o motivo de estar lançando no lugar do professor (mínimo 5 letras).");
    if (body.data > hojeBR()) throw bad("Não é possível lançar frequência de uma data futura.");

    const ativos = await ctx.db.query<{ id: string }>("select id from alunos where turma_id = $1 and ativo", [body.turma_id]);
    const enviados = new Set(body.presencas.map((p) => p.aluno_id));
    if (enviados.size !== body.presencas.length) throw bad("Há alunos repetidos na lista.");
    const faltantes = ativos.filter((a) => !enviados.has(a.id));
    if (faltantes.length) throw bad(`Faltam ${faltantes.length} aluno(s) na chamada. Recarregue a tela e tente de novo.`);

    return ctx.db.tx(async (q) => {
      const [c] = await q.query<{ id: string; atualizada_em: string }>(
        `insert into chamadas (turma_id, data, professor_id, lancada_por, motivo_coord) values ($1, $2, $3, $4, $5)
         on conflict (turma_id, data, professor_id) do update
           set atualizada_em = now(), lancada_por = excluded.lancada_por, motivo_coord = excluded.motivo_coord
         returning id, atualizada_em`,
        [body.turma_id, body.data, alvo.id, alvo.agindo ? req.sessao!.id : null, alvo.agindo ? motivo : null],
      );
      if (alvo.agindo) {
        await q.query("insert into chamada_logs (chamada_id, coordenador_id, motivo) values ($1, $2, $3)", [c.id, req.sessao!.id, motivo]);
      }

      // alunos que já tinham registro nesta chamada continuam válidos (mesmo inativos hoje); os demais precisam ser da turma
      const conhecidos = new Set([
        ...ativos.map((a) => a.id),
        ...(await q.query<{ aluno_id: string }>("select aluno_id from presencas where chamada_id = $1", [c.id])).map((r) => r.aluno_id),
      ]);
      const estranho = body.presencas.find((p) => !conhecidos.has(p.aluno_id));
      if (estranho) throw bad("Um dos alunos não pertence a esta turma.");

      if (body.presencas.length) {
        await q.query(
          `insert into presencas (chamada_id, aluno_id, status, observacao)
           select $1, x.aluno_id, x.status, nullif(x.obs, '')
             from unnest($2::uuid[], $3::text[], $4::text[]) as x(aluno_id, status, obs)
           on conflict (chamada_id, aluno_id) do update set status = excluded.status, observacao = excluded.observacao`,
          [c.id, body.presencas.map((p) => p.aluno_id), body.presencas.map((p) => p.status), body.presencas.map((p) => (p.observacao ?? "").trim())],
        );
      }
      const resumo = { P: 0, F: 0, J: 0 };
      for (const p of body.presencas) resumo[p.status] += 1;
      return { ok: true, atualizada_em: c.atualizada_em, resumo };
    });
  });

  // Relatório semanal (segunda a sexta) de uma turma.
  app.get("/turmas/:id/relatorio-semanal", { preHandler: exigir(ctx) }, async (req) => {
    const { id } = z.object({ id: Uuid }).parse(req.params);
    const { data } = z.object({ data: Data.optional() }).parse(req.query);
    await podeVer(req.sessao!, id);

    const [turma] = await ctx.db.query<{ id: string; nome: string; serie: string | null; turno: string | null }>("select id, nome, serie, turno from turmas where id = $1", [id]);
    if (!turma) throw notFound("Turma não encontrada.");

    const dias = semanaUtil(data ?? hojeBR());
    const [ini, fim] = [dias[0], dias[4]];

    const linhas = await ctx.db.query<{ data: string; professor_id: string; professor: string; aluno_id: string; status: string }>(
      `select c.data, c.professor_id, u.nome as professor, p.aluno_id, p.status
         from chamadas c
         join presencas p on p.chamada_id = c.id
         join usuarios u on u.id = c.professor_id
        where c.turma_id = $1 and c.data between $2 and $3`,
      [id, ini, fim],
    );
    const lancamentos = await ctx.db.query<{ data: string; professor: string; atualizada_em: string }>(
      `select c.data, u.nome as professor, c.atualizada_em
         from chamadas c join usuarios u on u.id = c.professor_id
        where c.turma_id = $1 and c.data between $2 and $3 order by c.data, u.nome`,
      [id, ini, fim],
    );
    const ids = [...new Set(linhas.map((l) => l.aluno_id))];
    const alunos = await ctx.db.query<{ id: string; nome: string; ativo: boolean }>(
      `select id, nome, ativo from alunos
        where (turma_id = $1 and ativo) or id = any($2::uuid[])
        order by nome_norm`,
      [id, ids],
    );
    const semAulaRows = await ctx.db.query<{ data: string; motivo: string }>(
      "select data, motivo from dias_sem_aula where data between $1 and $2",
      [ini, fim],
    );
    const semAulaMap = new Map(semAulaRows.map((r) => [r.data, r.motivo]));

    const porAlunoDia = new Map<string, string[]>();
    for (const l of linhas) {
      const k = `${l.aluno_id}|${l.data}`;
      porAlunoDia.set(k, [...(porAlunoDia.get(k) ?? []), l.status]);
    }
    const diasComRegistro = new Set(linhas.map((l) => l.data));
    const resSemana = await carregarResolucoes(ctx.db, ini, fim);

    const linhasAlunos = alunos.map((a) => {
      const celulas: Record<string, Cel> = {};
      let P = 0, F = 0, J = 0, parcial = 0;
      for (const d of dias) {
        const bruto = celula(porAlunoDia.get(`${a.id}|${d}`) ?? []);
        // divergência sem decisão da coordenação conta como "não lançado"; com decisão vale o status definido
        const c: Cel = bruto === "*" ? (resSemana.get(`${a.id}|${d}`)?.status ?? null) : (resSemana.get(`${a.id}|${d}`)?.status ?? bruto);
        celulas[d] = c;
        if (c === "P") P++;
        else if (c === "F") F++;
        else if (c === "J") J++;
        else if (c === "*") parcial++;
      }
      const registrados = P + F + J + parcial;
      return {
        id: a.id,
        nome: a.nome,
        ativo: a.ativo,
        celulas,
        presencas: P,
        faltas: F,
        justificadas: J,
        parciais: parcial,
        percentual: registrados ? Math.round(((P + parcial * 0.5) / registrados) * 100) : null,
      };
    });

    return {
      turma,
      inicio: ini,
      fim,
      dias: dias.map((d) => ({
        data: d,
        sem_aula: semAulaMap.get(d) ?? null,
        lancada: diasComRegistro.has(d),
        professores: lancamentos.filter((l) => l.data === d).map((l) => l.professor),
      })),
      alunos: linhasAlunos,
      resumo: {
        total_alunos: linhasAlunos.length,
        dias_lancados: diasComRegistro.size,
        faltas: linhasAlunos.reduce((s, a) => s + a.faltas, 0),
        justificadas: linhasAlunos.reduce((s, a) => s + a.justificadas, 0),
      },
    };
  });
}
