import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { exigir, type Contexto } from "../app.ts";
import { hashSenha, normalizarNascimento } from "../auth.ts";
import { addDays, anoLetivo, fimDeSemana, hojeBR, isISODate, semanaUtil } from "../dates.ts";
import { bad, notFound } from "../errors.ts";
import { aplicarPlano, montarPlano, resumir, type Escopo } from "../import/plano.ts";
import { interpretarLinhas, type ParseResult } from "../import/parse.ts";
import { linhasDoPdf } from "../import/pdf.ts";
import { carregarResolucoes } from "../resolucoes.ts";
import { norm, normUsuario, sugerirUsuario } from "../text.ts";

const Uuid = z.string().uuid("Identificador inválido.");
const Data = z.string().refine(isISODate, "Data inválida.");
const Escopo = z.enum(["turmas_do_pdf", "escola_toda"]);

const NovoProfessor = z.object({
  nome: z.string().trim().min(3, "Informe o nome completo.").max(100),
  usuario: z.string().trim().max(40).optional(),
  nascimento: z.string().min(1, "Informe a data de nascimento."),
  email: z.string().trim().max(120).optional(),
  disciplina: z.string().trim().max(120).optional(),
  turma_ids: z.array(Uuid).max(60).default([]),
});
const EditarProfessor = z.object({
  nome: z.string().trim().min(3).max(100).optional(),
  usuario: z.string().trim().min(2).max(40).optional(),
  ativo: z.boolean().optional(),
  nascimento: z.string().min(1).optional(),
  email: z.string().trim().max(120).optional(),
  disciplina: z.string().trim().max(120).optional(),
  turma_ids: z.array(Uuid).max(60).optional(),
});

/** Status do aluno no dia, juntando as chamadas de vários professores. */
function classe(status: string[]): "P" | "F" | "J" | "*" {
  const s = new Set(status);
  return s.size === 1 ? ([...s][0] as "P" | "F" | "J") : "*";
}

export function rotasCoord(app: FastifyInstance, ctx: Contexto) {
  const coord = { preHandler: exigir(ctx, "coordenacao") };
  const db = ctx.db;

  /* ============================================================================ painel do dia */
  app.get("/coord/painel", coord, async (req) => {
    const { data = hojeBR() } = z.object({ data: Data.optional() }).parse(req.query);
    const semana = semanaUtil(data);

    const [feriado] = await db.query<{ motivo: string }>("select motivo from dias_sem_aula where data = $1", [data]);
    const util = !fimDeSemana(data) && !feriado;
    const motivo = fimDeSemana(data) ? "Fim de semana" : (feriado?.motivo ?? null);

    // quem deveria lançar: professores ativos × turmas liberadas para eles
    const esperados = await db.query<{ prof_id: string; prof: string; turma_id: string; turma: string }>(
      `select u.id as prof_id, u.nome as prof, t.id as turma_id, t.nome as turma
         from usuarios u
         join professor_turmas pt on pt.usuario_id = u.id
         join turmas t on t.id = pt.turma_id
        where u.tipo = 'professor' and u.ativo and t.ativa
        order by u.nome, t.nome_norm`,
    );

    const periodo = [...new Set([data, ...semana])];
    const chamadas = await db.query<{ data: string; turma_id: string; professor_id: string; atualizada_em: string; lancada_por: string | null; motivo_coord: string | null; p: number; f: number; j: number }>(
      `select c.data, c.turma_id, c.professor_id, c.atualizada_em, c.lancada_por, c.motivo_coord,
              count(*) filter (where p.status = 'P')::int as p,
              count(*) filter (where p.status = 'F')::int as f,
              count(*) filter (where p.status = 'J')::int as j
         from chamadas c left join presencas p on p.chamada_id = c.id
        where c.data = any($1::date[])
        group by c.id`,
      [periodo],
    );
    const alunoDia = await db.query<{ data: string; turma_id: string; aluno_id: string; st: string[] }>(
      `select c.data, c.turma_id, p.aluno_id, array_agg(distinct p.status::text) as st
         from chamadas c join presencas p on p.chamada_id = c.id
        where c.data = any($1::date[])
        group by c.data, c.turma_id, p.aluno_id`,
      [periodo],
    );

    const resDias = await carregarResolucoes(db, [...periodo].sort()[0], [...periodo].sort().at(-1)!);
    const efetivo = (r: { aluno_id: string; data: string; st: string[] }) => resDias.get(`${r.aluno_id}|${r.data}`)?.status ?? classe(r.st);

    const cham = (d: string, t: string, p: string) => chamadas.find((c) => c.data === d && c.turma_id === t && c.professor_id === p);

    // professores
    const porProf = new Map<string, { id: string; nome: string; turmas: any[] }>();
    for (const e of esperados) {
      let pr = porProf.get(e.prof_id);
      if (!pr) porProf.set(e.prof_id, (pr = { id: e.prof_id, nome: e.prof, turmas: [] }));
      const c = cham(data, e.turma_id, e.prof_id);
      pr.turmas.push({
        id: e.turma_id,
        nome: e.turma,
        lancada: Boolean(c),
        atualizada_em: c?.atualizada_em ?? null,
        presentes: c?.p ?? 0,
        faltas: c?.f ?? 0,
        justificadas: c?.j ?? 0,
        por_coordenacao: Boolean(c?.lancada_por),
        motivo: c?.motivo_coord ?? null,
      });
    }
    // professor ativo sem turma liberada também aparece (para a coordenação notar)
    const semTurma = await db.query<{ id: string; nome: string }>(
      `select u.id, u.nome from usuarios u
        where u.tipo = 'professor' and u.ativo and not exists (select 1 from professor_turmas pt where pt.usuario_id = u.id)
        order by u.nome`,
    );
    const professores = [
      ...[...porProf.values()].map((p) => {
        const lanc = p.turmas.filter((t) => t.lancada).length;
        const status = !util ? "sem_aula" : lanc === p.turmas.length ? "ok" : lanc === 0 ? "pendente" : "parcial";
        return { ...p, lancadas: lanc, esperadas: p.turmas.length, status };
      }),
      ...semTurma.map((p) => ({ ...p, turmas: [], lancadas: 0, esperadas: 0, status: "sem_turma" })),
    ].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

    // totais do dia (aluno a aluno, sem contar duas vezes quem teve duas chamadas)
    const dosDia = alunoDia.filter((r) => r.data === data);
    const conta = { P: 0, F: 0, J: 0, "*": 0 };
    for (const r of dosDia) conta[efetivo(r)] += 1;
    const registrados = dosDia.length;

    // turmas
    const turmas = await db.query<{ id: string; nome: string; serie: string | null; turno: string | null; total: number }>(
      `select t.id, t.nome, t.serie, t.turno, (select count(*)::int from alunos a where a.turma_id = t.id and a.ativo) as total
         from turmas t where t.ativa order by t.nome_norm`,
    );
    const nomes = await db.query<{ turma_id: string; prof: string }>(
      `select c.turma_id, u.nome as prof from chamadas c join usuarios u on u.id = c.professor_id where c.data = $1 order by u.nome`,
      [data],
    );
    const turmasPainel = turmas.map((t) => {
      const regs = dosDia.filter((r) => r.turma_id === t.id);
      const c = { P: 0, F: 0, J: 0, "*": 0 };
      for (const r of regs) c[efetivo(r)] += 1;
      return {
        id: t.id,
        nome: t.nome,
        serie: t.serie,
        turno: t.turno,
        total_alunos: t.total,
        lancada: regs.length > 0,
        presentes: c.P,
        faltas: c.F,
        justificadas: c.J,
        lancada_por: nomes.filter((n) => n.turma_id === t.id).map((n) => n.prof),
      };
    });

    // tendência da semana
    const totalEsperado = esperados.length;
    const tendencia = semana.map((d) => {
      const util = !fimDeSemana(d);
      const lancadas = esperados.filter((e) => cham(d, e.turma_id, e.prof_id)).length;
      const regs = alunoDia.filter((r) => r.data === d);
      const c = { P: 0, F: 0, J: 0, "*": 0 };
      for (const r of regs) c[efetivo(r)] += 1;
      return {
        data: d,
        util,
        lancadas,
        esperadas: totalEsperado,
        percentual_presenca: regs.length ? Math.round(((c.P + c["*"] * 0.5) / regs.length) * 100) : null,
      };
    });

    // alunos com mais faltas nos últimos 30 dias
    const atencao = await db.query<{ id: string; nome: string; turma: string | null; faltas: number; justificadas: number }>(
      `with dia as (
         select p.aluno_id, c.data,
                case when r.status is not null then r.status::text
                     when count(distinct p.status) = 1 then min(p.status::text) else '*' end as st
           from presencas p
           join chamadas c on c.id = p.chamada_id
           left join resolucoes_dia r on r.aluno_id = p.aluno_id and r.data = c.data
          where c.data between $1 and $2
          group by p.aluno_id, c.data, r.status
       )
       select a.id, a.nome, t.nome as turma,
              count(*) filter (where d.st = 'F')::int as faltas,
              count(*) filter (where d.st = 'J')::int as justificadas
         from dia d
         join alunos a on a.id = d.aluno_id
         left join turmas t on t.id = a.turma_id
        where a.ativo
        group by a.id, a.nome, t.nome
       having count(*) filter (where d.st = 'F') > 0
        order by faltas desc, a.nome
        limit 10`,
      [addDays(data, -30), data],
    );

    const [totais] = await db.query<{ alunos: number; professores: number; turmas: number }>(
      `select (select count(*)::int from alunos where ativo) as alunos,
              (select count(*)::int from usuarios where tipo = 'professor' and ativo) as professores,
              (select count(*)::int from turmas where ativa) as turmas`,
    );

    const lancadasHoje = esperados.filter((e) => cham(data, e.turma_id, e.prof_id)).length;
    return {
      data,
      util,
      motivo,
      kpis: {
        esperadas: totalEsperado,
        lancadas: lancadasHoje,
        pendentes: Math.max(0, totalEsperado - lancadasHoje),
        presentes: conta.P,
        faltas: conta.F,
        justificadas: conta.J,
        parciais: conta["*"],
        percentual_presenca: registrados ? Math.round(((conta.P + conta["*"] * 0.5) / registrados) * 100) : null,
        ...totais,
      },
      professores,
      turmas: turmasPainel,
      tendencia,
      alunos_atencao: atencao,
    };
  });


  /* ================================================================== relatório do dia (todas as turmas) */
  /** Coordenação vê todas as turmas; professor vê só as turmas liberadas para ele. */
  const relatorioDia = async (req: import("fastify").FastifyRequest) => {
    const { data = hojeBR() } = z.object({ data: Data.optional() }).parse(req.query);
    const sess = req.sessao!;
    const [feriado] = await db.query<{ motivo: string }>("select motivo from dias_sem_aula where data = $1", [data]);
    const motivo = fimDeSemana(data) ? "Fim de semana" : (feriado?.motivo ?? null);

    const turmas = await db.query<{ id: string; nome: string; serie: string | null; turno: string | null }>(
      sess.tipo === "coordenacao"
        ? "select id, nome, serie, turno from turmas where ativa order by nome_norm"
        : `select t.id, t.nome, t.serie, t.turno from turmas t join professor_turmas pt on pt.turma_id = t.id
            where t.ativa and pt.usuario_id = $1 order by t.nome_norm`,
      sess.tipo === "coordenacao" ? [] : [sess.id],
    );
    const linhas = await db.query<{ turma_id: string; aluno_id: string; aluno: string; status: string; observacao: string | null; professor: string; por_coord: string | null }>(
      `select c.turma_id, p.aluno_id, a.nome as aluno, p.status::text as status, p.observacao, u.nome as professor, cu.nome as por_coord
         from chamadas c
         join presencas p on p.chamada_id = c.id
         join alunos a on a.id = p.aluno_id
         join usuarios u on u.id = c.professor_id
         left join usuarios cu on cu.id = c.lancada_por
        where c.data = $1
        order by a.nome_norm`,
      [data],
    );
    const totais = await db.query<{ turma_id: string; total: number }>(
      "select turma_id, count(*)::int as total from alunos where ativo and turma_id is not null group by turma_id",
    );
    const total = new Map(totais.map((t) => [t.turma_id, t.total]));
    const resHoje = await carregarResolucoes(db, data, data);

    const saida = turmas.map((t) => {
      const mine = linhas.filter((l) => l.turma_id === t.id);
      const porAluno = new Map<string, { nome: string; st: string[]; obs: string[]; res: "P" | "F" | "J" | null }>();
      for (const l of mine) {
        const x = porAluno.get(l.aluno_id) ?? { nome: l.aluno, st: [], obs: [], res: resHoje.get(`${l.aluno_id}|${data}`)?.status ?? null };
        x.st.push(l.status);
        if (l.observacao) x.obs.push(l.observacao);
        porAluno.set(l.aluno_id, x);
      }
      const faltas: Array<{ nome: string }> = [];
      const justificadas: Array<{ nome: string; observacao: string | null }> = [];
      const divergentes: Array<{ nome: string }> = [];
      let presentes = 0;
      for (const a of porAluno.values()) {
        const c = a.res ?? classe(a.st);
        if (c === "P") presentes++;
        else if (c === "F") faltas.push({ nome: a.nome });
        else if (c === "J") justificadas.push({ nome: a.nome, observacao: a.obs[0] ?? null });
        else divergentes.push({ nome: a.nome });
      }
      return {
        id: t.id,
        nome: t.nome,
        serie: t.serie,
        turno: t.turno,
        total_alunos: total.get(t.id) ?? 0,
        lancada: porAluno.size > 0,
        professores: [...new Set(mine.map((l) => l.professor))],
        por_coordenacao: [...new Set(mine.filter((l) => l.por_coord).map((l) => l.por_coord as string))],
        presentes,
        faltas,
        justificadas,
        divergentes,
      };
    });
    return { data, util: !motivo, motivo, turmas: saida };
  };
  app.get("/coord/relatorio-dia", coord, relatorioDia);
  app.get("/relatorio-dia", { preHandler: exigir(ctx) }, relatorioDia);

  /* ========================================================================== professores */
  async function turmasDe(ids: string[]) {
    if (!ids.length) return new Map<string, Array<{ id: string; nome: string }>>();
    const rows = await db.query<{ usuario_id: string; id: string; nome: string }>(
      `select pt.usuario_id, t.id, t.nome from professor_turmas pt join turmas t on t.id = pt.turma_id
        where pt.usuario_id = any($1::uuid[]) order by t.nome_norm`,
      [ids],
    );
    const m = new Map<string, Array<{ id: string; nome: string }>>();
    for (const r of rows) m.set(r.usuario_id, [...(m.get(r.usuario_id) ?? []), { id: r.id, nome: r.nome }]);
    return m;
  }

  async function usuarioLivre(base: string, ignorar?: string): Promise<string> {
    let candidato = base || "professor";
    for (let i = 2; i < 100; i++) {
      const [x] = await db.query<{ id: string }>("select id from usuarios where usuario = $1", [candidato]);
      if (!x || x.id === ignorar) return candidato;
      candidato = `${base}${i}`;
    }
    throw bad("Não foi possível gerar um usuário livre. Informe outro.");
  }

  async function checarTurmas(ids: string[]) {
    if (!ids.length) return;
    const r = await db.query<{ n: number }>("select count(*)::int as n from turmas where id = any($1::uuid[])", [ids]);
    if (r[0].n !== new Set(ids).size) throw bad("Alguma turma informada não existe.");
  }

  app.get("/coord/professores", coord, async () => {
    const lista = await db.query<{ id: string; nome: string; usuario: string; ativo: boolean; ultimo_login: string | null; email: string | null; disciplina: string | null }>(
      "select id, nome, usuario, ativo, ultimo_login, email, disciplina from usuarios where tipo = 'professor' order by ativo desc, nome",
    );
    const turmas = await turmasDe(lista.map((p) => p.id));
    return lista.map((p) => ({ ...p, turmas: turmas.get(p.id) ?? [] }));
  });

  app.post("/coord/professores", coord, async (req, reply) => {
    const b = NovoProfessor.parse(req.body);
    const nasc = normalizarNascimento(b.nascimento);
    if (!nasc) throw bad("Data de nascimento inválida. Use o formato dd/mm/aaaa.");
    await checarTurmas(b.turma_ids);

    const usuario = await usuarioLivre(normUsuario(b.usuario || sugerirUsuario(b.nome)));
    const senhaHash = await hashSenha(nasc);
    const id = await db.tx(async (q) => {
      const [u] = await q.query<{ id: string }>(
        "insert into usuarios (tipo, nome, usuario, senha_hash, email, disciplina) values ('professor', $1, $2, $3, $4, $5) returning id",
        [b.nome, usuario, senhaHash, b.email || null, b.disciplina || null],
      );
      for (const t of new Set(b.turma_ids)) await q.query("insert into professor_turmas (usuario_id, turma_id) values ($1, $2)", [u.id, t]);
      return u.id;
    });
    reply.status(201);
    return { id, usuario };
  });

  app.patch("/coord/professores/:id", coord, async (req) => {
    const { id } = z.object({ id: Uuid }).parse(req.params);
    const b = EditarProfessor.parse(req.body);
    const [atual] = await db.query<{ id: string }>("select id from usuarios where id = $1 and tipo = 'professor'", [id]);
    if (!atual) throw notFound("Professor não encontrado.");

    let usuario: string | undefined;
    if (b.usuario) {
      usuario = normUsuario(b.usuario);
      const [x] = await db.query<{ id: string }>("select id from usuarios where usuario = $1 and id <> $2", [usuario, id]);
      if (x) throw bad("Este usuário já está em uso.");
    }
    let senhaHash: string | undefined;
    if (b.nascimento) {
      const nasc = normalizarNascimento(b.nascimento);
      if (!nasc) throw bad("Data de nascimento inválida. Use o formato dd/mm/aaaa.");
      senhaHash = await hashSenha(nasc);
    }
    if (b.turma_ids) await checarTurmas(b.turma_ids);

    await db.tx(async (q) => {
      await q.query(
        `update usuarios set nome = coalesce($2, nome), usuario = coalesce($3, usuario),
                ativo = coalesce($4, ativo), senha_hash = coalesce($5, senha_hash),
                email = case when $6::boolean then nullif($7, '') else email end,
                disciplina = case when $8::boolean then nullif($9, '') else disciplina end where id = $1`,
        [id, b.nome ?? null, usuario ?? null, b.ativo ?? null, senhaHash ?? null, b.email !== undefined, b.email ?? "", b.disciplina !== undefined, b.disciplina ?? ""],
      );
      if (b.turma_ids) {
        await q.query("delete from professor_turmas where usuario_id = $1", [id]);
        for (const t of new Set(b.turma_ids)) await q.query("insert into professor_turmas (usuario_id, turma_id) values ($1, $2)", [id, t]);
      }
    });
    return { ok: true };
  });

  /** Apaga o professor. Se ele já tem chamadas, só apaga com `?com_historico=1` (as chamadas dele somem junto). */
  app.delete("/coord/professores/:id", coord, async (req) => {
    const { id } = z.object({ id: Uuid }).parse(req.params);
    const { com_historico } = z.object({ com_historico: z.enum(["1"]).optional() }).parse(req.query);
    const [prof] = await db.query<{ id: string }>("select id from usuarios where id = $1 and tipo = 'professor'", [id]);
    if (!prof) throw notFound("Professor não encontrado.");
    const [{ n }] = await db.query<{ n: number }>("select count(*)::int as n from chamadas where professor_id = $1", [id]);
    if (n > 0 && !com_historico) throw bad(`Este professor tem ${n} chamada(s) lançada(s). Desative em vez de apagar, ou confirme apagar também o histórico.`);
    await db.tx(async (q) => {
      await q.query("delete from chamada_logs where chamada_id in (select id from chamadas where professor_id = $1)", [id]);
      await q.query("delete from chamadas where professor_id = $1", [id]); // presenças saem em cascata
      await q.query("update chamadas set lancada_por = null where lancada_por = $1", [id]);
      await q.query("update resolucoes_dia set resolvido_por = null where resolvido_por = $1", [id]);
      await q.query("delete from usuarios where id = $1", [id]); // turmas liberadas saem em cascata
    });
    return { ok: true, chamadas_apagadas: n };
  });

  /* ============================================================================== turmas */
  app.get("/coord/turmas", coord, async () => {
    const turmas = await db.query<{ id: string; nome: string; serie: string | null; turno: string | null; ativa: boolean; ano_letivo: number; alunos: number }>(
      `select t.id, t.nome, t.serie, t.turno, t.ativa, t.ano_letivo,
              (select count(*)::int from alunos a where a.turma_id = t.id and a.ativo) as alunos
         from turmas t order by t.ativa desc, t.nome_norm`,
    );
    const profs = await db.query<{ turma_id: string; id: string; nome: string }>(
      `select pt.turma_id, u.id, u.nome from professor_turmas pt join usuarios u on u.id = pt.usuario_id
        where u.ativo order by u.nome`,
    );
    return turmas.map((t) => ({ ...t, professores: profs.filter((p) => p.turma_id === t.id).map((p) => ({ id: p.id, nome: p.nome })) }));
  });

  app.post("/coord/turmas", coord, async (req, reply) => {
    const { nome } = z.object({ nome: z.string().trim().min(1, "Informe o nome da turma.").max(40) }).parse(req.body);
    const [t] = await db.query<{ id: string }>(
      `insert into turmas (nome, nome_norm, ano_letivo) values ($1, $2, $3)
       on conflict (nome_norm) do update set ativa = true returning id`,
      [nome, norm(nome), anoLetivo(hojeBR())],
    );
    reply.status(201);
    return t;
  });

  app.patch("/coord/turmas/:id", coord, async (req) => {
    const { id } = z.object({ id: Uuid }).parse(req.params);
    const b = z.object({ nome: z.string().trim().min(1).max(40).optional(), ativa: z.boolean().optional() }).parse(req.body);
    const r = await db.query(
      `update turmas set nome = coalesce($2, nome), nome_norm = coalesce($3, nome_norm), ativa = coalesce($4, ativa)
        where id = $1 returning id`,
      [id, b.nome ?? null, b.nome ? norm(b.nome) : null, b.ativa ?? null],
    );
    if (!r.length) throw notFound("Turma não encontrada.");
    return { ok: true };
  });

  /* ============================================================================== alunos */
  /* ================================================================== ficha de frequência de um aluno */
  app.get("/coord/alunos/:id/frequencia", coord, async (req) => {
    const { id } = z.object({ id: Uuid }).parse(req.params);
    const hoje = hojeBR();
    const q = z.object({ de: Data.optional(), ate: Data.optional() }).parse(req.query);
    const ate = q.ate ?? hoje;
    const de = q.de ?? addDays(ate, -29);
    if (de > ate) throw bad("A data inicial precisa ser anterior à final.");
    if (addDays(de, 400) < ate) throw bad("Escolha um período de no máximo 13 meses.");

    const [a] = await db.query<{
      id: string; nome: string; matricula: string | null; ativo: boolean; entrada_em: string; saida_em: string | null;
      turma_id: string | null; turma: string | null; serie: string | null; turno: string | null; curso: string | null; ano_letivo: number | null;
    }>(
      `select a.id, a.nome, a.matricula, a.ativo, a.entrada_em, a.saida_em, a.turma_id,
              t.nome as turma, t.serie, t.turno, t.curso, t.ano_letivo
         from alunos a left join turmas t on t.id = a.turma_id where a.id = $1`,
      [id],
    );
    if (!a) throw notFound("Aluno não encontrado.");

    const regs = await db.query<{ data: string; status: string; observacao: string | null; turma: string; professor: string; por_coord: string | null; disciplina: string | null; hora: string }>(
      `select c.data, p.status::text as status, p.observacao, t.nome as turma, u.nome as professor, cu.nome as por_coord,
              u.disciplina, c.atualizada_em::text as hora
         from presencas p
         join chamadas c on c.id = p.chamada_id
         join turmas t on t.id = c.turma_id
         join usuarios u on u.id = c.professor_id
         left join usuarios cu on cu.id = c.lancada_por
        where p.aluno_id = $1 and c.data between $2 and $3
        order by c.data, u.nome`,
      [id, de, ate],
    );
    const resAluno = await carregarResolucoes(db, de, ate);
    const folgas = await db.query<{ data: string; motivo: string }>("select data, motivo from dias_sem_aula where data between $1 and $2", [de, ate]);
    const folga = new Map(folgas.map((f) => [f.data, f.motivo]));

    const dias: Array<{
      data: string; util: boolean; sem_aula: string | null; status: "P" | "F" | "J" | "*" | null;
      turma: string | null; professores: string[]; observacoes: string[]; por_coordenacao: boolean;
      registros: Array<{ professor: string; disciplina: string | null; turma: string; status: string; observacao: string | null; hora: string; por_coordenacao: string | null }>;
      resolucao: { status: string; motivo: string; por: string | null } | null;
    }> = [];
    const resumo = { dias_letivos: 0, presentes: 0, faltas: 0, justificadas: 0, parciais: 0, sem_registro: 0, percentual: null as number | null };
    for (let d = de; d <= ate; d = addDays(d, 1)) {
      const mine = regs.filter((r) => r.data === d);
      const util = !fimDeSemana(d) && !folga.has(d);
      // sem lançamento: fins de semana e dias fora do período em que o aluno esteve na escola não aparecem
      if (!mine.length && (d > hoje || fimDeSemana(d) || d < a.entrada_em || (a.saida_em && d > a.saida_em))) continue;
      const resolvida = resAluno.get(`${id}|${d}`) ?? null;
      const status = mine.length ? (resolvida?.status ?? classe(mine.map((r) => r.status))) : null;
      dias.push({
        data: d,
        util,
        sem_aula: fimDeSemana(d) ? "Fim de semana" : (folga.get(d) ?? null),
        status,
        turma: mine[0]?.turma ?? null,
        professores: [...new Set(mine.map((r) => r.professor))],
        observacoes: mine.map((r) => r.observacao).filter((x): x is string => Boolean(x)),
        por_coordenacao: mine.some((r) => r.por_coord),
        resolucao: resolvida && mine.length ? { status: resolvida.status, motivo: resolvida.motivo, por: resolvida.por } : null,
        registros: mine.map((r) => ({ professor: r.professor, disciplina: r.disciplina, turma: r.turma, status: r.status, observacao: r.observacao, hora: r.hora, por_coordenacao: r.por_coord })),
      });
      if (status === "P") resumo.presentes++;
      else if (status === "F") resumo.faltas++;
      else if (status === "J") resumo.justificadas++;
      else if (status === "*") resumo.parciais++;
      else if (util && d <= hoje) resumo.sem_registro++;
    }
    resumo.dias_letivos = resumo.presentes + resumo.faltas + resumo.justificadas + resumo.parciais;
    resumo.percentual = resumo.dias_letivos ? Math.round(((resumo.presentes + resumo.parciais * 0.5) / resumo.dias_letivos) * 100) : null;

    return {
      aluno: {
        id: a.id, nome: a.nome, matricula: a.matricula, ativo: a.ativo, entrada_em: a.entrada_em, saida_em: a.saida_em,
        turma: a.turma_id ? { id: a.turma_id, nome: a.turma, serie: a.serie, turno: a.turno, curso: a.curso, ano_letivo: a.ano_letivo } : null,
      },
      de,
      ate,
      resumo,
      dias,
    };
  });

  /** Dias em que o mesmo aluno teve resultados diferentes lançados por professores diferentes. */
  app.get("/coord/divergencias", coord, async (req) => {
    const q = z.object({ de: Data.optional(), ate: Data.optional(), turma_id: Uuid.optional() }).parse(req.query);
    const ate = q.ate ?? hojeBR();
    const de = q.de ?? addDays(ate, -29);
    if (de > ate) throw bad("A data inicial precisa ser anterior à final.");
    if (addDays(de, 400) < ate) throw bad("Escolha um período de no máximo 13 meses.");
    const p: unknown[] = [de, ate];
    const filtroTurma = q.turma_id ? `and a.turma_id = $${p.push(q.turma_id)}` : "";
    const rows = await db.query<{
      aluno_id: string; aluno: string; turma: string | null; data: string; status: string; professor: string;
      disciplina: string | null; turma_chamada: string; hora: string; observacao: string | null;
    }>(
      `select a.id as aluno_id, a.nome as aluno, t.nome as turma, c.data, p.status::text as status, u.nome as professor,
              u.disciplina, tc.nome as turma_chamada, c.atualizada_em::text as hora, p.observacao
         from presencas p
         join chamadas c on c.id = p.chamada_id
         join alunos a on a.id = p.aluno_id
         left join turmas t on t.id = a.turma_id
         join turmas tc on tc.id = c.turma_id
         join usuarios u on u.id = c.professor_id
        where c.data between $1 and $2 ${filtroTurma}
          and exists (select 1 from presencas p2 join chamadas c2 on c2.id = p2.chamada_id
                       where p2.aluno_id = p.aluno_id and c2.data = c.data and p2.status <> p.status)
        order by c.data desc, t.nome_norm, a.nome_norm, c.atualizada_em`,
      p,
    );
    const mapa = new Map<string, { aluno_id: string; aluno: string; turma: string | null; data: string; registros: Array<Record<string, unknown>> }>();
    for (const r of rows) {
      const k = `${r.data}|${r.aluno_id}`;
      if (!mapa.has(k)) mapa.set(k, { aluno_id: r.aluno_id, aluno: r.aluno, turma: r.turma, data: r.data, registros: [] });
      mapa.get(k)!.registros.push({ professor: r.professor, disciplina: r.disciplina, turma: r.turma_chamada, status: r.status, hora: r.hora, observacao: r.observacao });
    }
    const resolvidas = await carregarResolucoes(db, de, ate);
    const itens = [...mapa.values()].map((i) => ({ ...i, resolucao: resolvidas.get(`${i.aluno_id}|${i.data}`) ?? null }));
    return { de, ate, itens };
  });

  /** A coordenação decide o status final do dia. Os registros dos professores permanecem intactos. */
  app.post("/coord/divergencias/resolver", coord, async (req) => {
    const b = z
      .object({
        aluno_id: Uuid,
        data: Data,
        status: z.enum(["P", "F", "J"]),
        motivo: z.string().trim().min(5, "Informe o motivo da decisão (mínimo 5 letras).").max(300),
      })
      .parse(req.body);
    const [tem] = await db.query<{ n: number }>(
      "select count(*)::int as n from presencas p join chamadas c on c.id = p.chamada_id where p.aluno_id = $1 and c.data = $2",
      [b.aluno_id, b.data],
    );
    if (!tem || tem.n === 0) throw notFound("Não há registro deste aluno neste dia.");
    await db.query(
      `insert into resolucoes_dia (aluno_id, data, status, motivo, resolvido_por) values ($1, $2, $3, $4, $5)
       on conflict (aluno_id, data) do update set status = excluded.status, motivo = excluded.motivo,
         resolvido_por = excluded.resolvido_por, criado_em = now()`,
      [b.aluno_id, b.data, b.status, b.motivo, req.sessao!.id],
    );
    return { ok: true };
  });

  app.post("/coord/divergencias/desfazer", coord, async (req) => {
    const b = z.object({ aluno_id: Uuid, data: Data }).parse(req.body);
    await db.query("delete from resolucoes_dia where aluno_id = $1 and data = $2", [b.aluno_id, b.data]);
    return { ok: true };
  });

  app.get("/coord/alunos", coord, async (req) => {
    const q = z
      .object({
        turma_id: Uuid.optional(),
        busca: z.string().trim().max(80).optional(),
        situacao: z.enum(["ativos", "inativos", "todos"]).default("ativos"),
        limite: z.coerce.number().int().min(1).max(500).default(200),
        pagina: z.coerce.number().int().min(0).default(0),
      })
      .parse(req.query);

    const where: string[] = [];
    const p: unknown[] = [];
    if (q.turma_id) where.push(`a.turma_id = $${p.push(q.turma_id)}`);
    if (q.busca) where.push(`a.nome_norm like $${p.push(`%${norm(q.busca)}%`)}`);
    if (q.situacao === "ativos") where.push("a.ativo");
    if (q.situacao === "inativos") where.push("not a.ativo");
    const filtro = where.length ? `where ${where.join(" and ")}` : "";

    const [{ total }] = await db.query<{ total: number }>(`select count(*)::int as total from alunos a ${filtro}`, p);
    const itens = await db.query(
      `select a.id, a.nome, a.matricula, a.ativo, a.entrada_em, a.saida_em, a.turma_id, t.nome as turma
         from alunos a left join turmas t on t.id = a.turma_id
         ${filtro}
        order by t.nome_norm nulls last, a.nome_norm
        limit ${q.limite} offset ${q.pagina * q.limite}`,
      p,
    );
    return { total, itens };
  });

  app.post("/coord/alunos", coord, async (req, reply) => {
    const b = z
      .object({ nome: z.string().trim().min(3, "Informe o nome do aluno.").max(120), matricula: z.string().trim().max(30).optional(), turma_id: Uuid })
      .parse(req.body);
    const [t] = await db.query("select id from turmas where id = $1", [b.turma_id]);
    if (!t) throw bad("Turma não encontrada.");
    if (b.matricula) {
      const [x] = await db.query("select id from alunos where matricula = $1", [b.matricula]);
      if (x) throw bad("Já existe um aluno com esta matrícula.");
    }
    const [a] = await db.query<{ id: string }>(
      "insert into alunos (nome, nome_norm, matricula, turma_id) values ($1, $2, $3, $4) returning id",
      [b.nome, norm(b.nome), b.matricula || null, b.turma_id],
    );
    reply.status(201);
    return a;
  });

  app.patch("/coord/alunos/:id", coord, async (req) => {
    const { id } = z.object({ id: Uuid }).parse(req.params);
    const b = z
      .object({
        nome: z.string().trim().min(3).max(120).optional(),
        matricula: z.string().trim().max(30).nullable().optional(),
        turma_id: Uuid.optional(),
        ativo: z.boolean().optional(),
      })
      .parse(req.body);
    const [atual] = await db.query<{ id: string; ativo: boolean }>("select id, ativo from alunos where id = $1", [id]);
    if (!atual) throw notFound("Aluno não encontrado.");
    if (b.turma_id) {
      const [t] = await db.query("select id from turmas where id = $1", [b.turma_id]);
      if (!t) throw bad("Turma não encontrada.");
    }
    if (b.matricula) {
      const [x] = await db.query("select id from alunos where matricula = $1 and id <> $2", [b.matricula, id]);
      if (x) throw bad("Já existe um aluno com esta matrícula.");
    }
    const hoje = hojeBR();
    await db.query(
      `update alunos set nome = coalesce($2, nome), nome_norm = coalesce($3, nome_norm),
              matricula = case when $4::boolean then $5 else matricula end,
              turma_id = coalesce($6, turma_id),
              ativo = coalesce($7, ativo),
              saida_em = case when $7 is true then null when $7 is false then $8::date else saida_em end,
              atualizado_em = now()
        where id = $1`,
      [id, b.nome ?? null, b.nome ? norm(b.nome) : null, b.matricula !== undefined, b.matricula || null, b.turma_id ?? null, b.ativo ?? null, hoje],
    );
    return { ok: true };
  });

  /* ================================================================ importação de PDF (trimestral) */
  async function carregarImportacao(id: string) {
    const [imp] = await db.query<{ id: string; arquivo: string; status: string; dados: ParseResult; criado_em: string }>(
      "select id, arquivo, status, dados, criado_em from importacoes where id = $1",
      [id],
    );
    if (!imp) throw notFound("Importação não encontrada.");
    return imp;
  }

  async function previa(id: string, escopo: Escopo) {
    const imp = await carregarImportacao(id);
    const plano = await montarPlano(db, imp.dados, escopo);
    const lim = <T,>(l: T[]) => l.slice(0, 300);
    return {
      id: imp.id,
      arquivo: imp.arquivo,
      status: imp.status,
      estrategia: imp.dados.estrategia,
      anoLetivo: plano.anoLetivo,
      turmas: imp.dados.turmas.map((t) => ({
        nome: t.nome,
        serie: t.serie,
        turno: t.turno,
        curso: t.curso,
        total: t.alunos.length,
        saidas: t.alunos.filter((a) => a.situacao).length,
        alunos: t.alunos.slice(0, 500),
      })),
      ignoradas: imp.dados.ignoradas.slice(0, 60),
      resumo: resumir(plano),
      detalhes: {
        novos: lim(plano.novos),
        movidos: lim(plano.movidos.map(({ nome, turma, de }) => ({ nome, turma, de }))),
        reativados: lim(plano.reativados.map(({ nome, turma, de }) => ({ nome, turma, de }))),
        inativados: lim(plano.inativados.map(({ nome, turma }) => ({ nome, turma }))),
        saidos: lim(plano.saidos.map(({ nome, turma, situacao, saida }) => ({ nome, turma, situacao, saida }))),
      },
    };
  }

  app.post("/coord/importacoes", coord, async (req, reply) => {
    const arquivo = await req.file();
    if (!arquivo) throw bad("Envie o arquivo PDF.");
    const buf = await arquivo.toBuffer();
    if (buf.subarray(0, 5).toString("latin1") !== "%PDF-") throw bad("O arquivo enviado não é um PDF.");

    let linhas: string[];
    try {
      linhas = await linhasDoPdf(new Uint8Array(buf));
    } catch (e) {
      req.log.warn(e);
      throw bad("Não consegui ler este PDF. Confira se ele não é uma imagem escaneada nem está protegido por senha.");
    }
    const lido = interpretarLinhas(linhas);
    if (lido.estrategia === "nenhuma") {
      reply.status(422);
      return { erro: "Não encontrei turmas e alunos neste PDF.", ignoradas: lido.ignoradas.slice(0, 40) };
    }

    const [imp] = await db.query<{ id: string }>(
      "insert into importacoes (usuario_id, arquivo, dados) values ($1, $2, $3::jsonb) returning id",
      [req.sessao!.id, (arquivo.filename || "lista.pdf").slice(0, 200), JSON.stringify({ ...lido, ignoradas: lido.ignoradas.slice(0, 200) })],
    );
    reply.status(201);
    return previa(imp.id, "turmas_do_pdf");
  });

  app.get("/coord/importacoes", coord, async () =>
    db.query(
      `select i.id, i.arquivo, i.status, i.criado_em, i.aplicada_em, i.resumo, u.nome as por
         from importacoes i left join usuarios u on u.id = i.usuario_id
        order by i.criado_em desc limit 30`,
    ),
  );

  app.get("/coord/importacoes/:id", coord, async (req) => {
    const { id } = z.object({ id: Uuid }).parse(req.params);
    const { escopo } = z.object({ escopo: Escopo.default("turmas_do_pdf") }).parse(req.query);
    return previa(id, escopo);
  });

  app.post("/coord/importacoes/:id/confirmar", coord, async (req) => {
    const { id } = z.object({ id: Uuid }).parse(req.params);
    const { escopo } = z.object({ escopo: Escopo.default("turmas_do_pdf") }).parse(req.body ?? {});
    const imp = await carregarImportacao(id);
    if (imp.status !== "pendente") throw bad("Esta importação já foi tratada.");

    return db.tx(async (q) => {
      // recalcula dentro da transação: o banco pode ter mudado desde a conferência
      const plano = await montarPlano(q, imp.dados, escopo);
      const aplicado = await aplicarPlano(q, plano);
      const resumo = { ...resumir(plano), aplicado, escopo };
      await q.query("update importacoes set status = 'aplicada', resumo = $2::jsonb, aplicada_em = now() where id = $1", [id, JSON.stringify(resumo)]);
      return { ok: true, resumo, aplicado };
    });
  });

  app.post("/coord/importacoes/:id/cancelar", coord, async (req) => {
    const { id } = z.object({ id: Uuid }).parse(req.params);
    await db.query("update importacoes set status = 'cancelada' where id = $1 and status = 'pendente'", [id]);
    return { ok: true };
  });

  /* ======================================================================== dias sem aula */
  app.get("/coord/dias-sem-aula", coord, async () =>
    db.query("select data, motivo from dias_sem_aula order by data"),
  );

  app.post("/coord/dias-sem-aula", coord, async (req, reply) => {
    const b = z.object({ data: Data, motivo: z.string().trim().min(2, "Informe o motivo.").max(80) }).parse(req.body);
    await db.query("insert into dias_sem_aula (data, motivo) values ($1, $2) on conflict (data) do update set motivo = excluded.motivo", [b.data, b.motivo]);
    reply.status(201);
    return { ok: true };
  });

  app.delete("/coord/dias-sem-aula/:data", coord, async (req) => {
    const { data } = z.object({ data: Data }).parse(req.params);
    await db.query("delete from dias_sem_aula where data = $1", [data]);
    return { ok: true };
  });
}
