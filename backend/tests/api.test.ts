import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, describe, test } from "node:test";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app.ts";
import type { Config } from "../src/config.ts";
import { createMemoryDb, type Db } from "../src/db.ts";
import { migrate } from "../src/migrate.ts";
import { garantirCoordenacao } from "../src/seed.ts";

const cfg: Config = { port: 0, jwtSecret: "t".repeat(48), coordUser: "coordenacao", coordPassword: "GSE", corsOrigins: [], isProd: false };
const SEG = "2026-12-14"; // segunda-feira
const TER = "2026-12-15";
const SAB = "2026-12-19";

let db: Db;
let app: FastifyInstance;

async function call(method: string, url: string, opts: { token?: string; body?: unknown; payload?: Buffer; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = { ...(opts.headers ?? {}) };
  if (opts.token) headers.authorization = `Bearer ${opts.token}`;
  const r = await app.inject({ method: method as any, url, headers, payload: (opts.payload ?? (opts.body as any)) as any });
  let json: any;
  try { json = r.json(); } catch { json = undefined; }
  return { status: r.statusCode, json };
}

async function login(usuario: string, senha: string) {
  const r = await call("POST", "/auth/login", { body: { usuario, senha } });
  return { ...r, token: r.json?.token as string };
}

function pdfUpload(nome: string) {
  const buf = readFileSync(new URL(`./fixtures/${nome}`, import.meta.url));
  const b = "----genomaTeste";
  const head = Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="arquivo"; filename="${nome}"\r\nContent-Type: application/pdf\r\n\r\n`);
  const tail = Buffer.from(`\r\n--${b}--\r\n`);
  return { payload: Buffer.concat([head, buf, tail]), headers: { "content-type": `multipart/form-data; boundary=${b}` } };
}

before(async () => {
  db = await createMemoryDb();
  await migrate(db, () => {});
  await garantirCoordenacao(db, cfg, () => {});
  app = await buildApp(db, cfg);
});
after(async () => {
  await app.close();
  await db.close();
});

describe("banco", () => {
  test("migrações são idempotentes e ligam o RLS", async () => {
    assert.deepEqual(await migrate(db, () => {}), []);
    const t = await db.query<{ relname: string; relrowsecurity: boolean }>(
      "select relname, relrowsecurity from pg_class where relname in ('usuarios','alunos','chamadas','presencas','turmas','importacoes','dias_sem_aula','professor_turmas')",
    );
    assert.equal(t.length, 8);
    assert.ok(t.every((x) => x.relrowsecurity), "toda tabela precisa de RLS ligado");
  });
});

describe("login", () => {
  test("coordenação entra com coordenacao / GSE (com ou sem acento no usuário)", async () => {
    assert.equal((await login("coordenacao", "GSE")).status, 200);
    assert.equal((await login("Coordenação", "GSE")).status, 200);
  });
  test("senha errada, minúscula ou usuário inexistente falham com a mesma mensagem", async () => {
    const a = await login("coordenacao", "gse");
    const b = await login("naoexiste", "GSE");
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.equal(a.json.erro, b.json.erro);
  });
  test("bloqueia depois de muitas tentativas erradas", async () => {
    let ultimo = 0;
    for (let i = 0; i < 9; i++) ultimo = (await login("alvo.teste", "x")).status;
    assert.equal(ultimo, 429);
  });
  test("rotas exigem token e o tipo certo", async () => {
    assert.equal((await call("GET", "/coord/painel")).status, 401);
    assert.equal((await call("GET", "/me", { token: "lixo" })).status, 401);
  });
});

describe("fluxo completo: importação, professor, frequência e atualização trimestral", () => {
  let coord: string;
  let prof: string;
  let prof2: string;
  let t701: string;
  let t801: string;
  const ids: Record<string, string> = {};

  test("importa o PDF do 1º trimestre", async () => {
    coord = (await login("coordenacao", "GSE")).token;
    const up = pdfUpload("lista1.pdf");
    const r = await call("POST", "/coord/importacoes", { token: coord, ...up });
    assert.equal(r.status, 201);
    assert.equal(r.json.resumo.novos, 5);
    assert.deepEqual(r.json.turmas.map((t: any) => [t.nome, t.total]), [["701", 3], ["801", 2]]);

    const ok = await call("POST", `/coord/importacoes/${r.json.id}/confirmar`, { token: coord, body: {} });
    assert.equal(ok.status, 200);
    assert.equal(ok.json.aplicado.criados, 5);

    const turmas = (await call("GET", "/coord/turmas", { token: coord })).json;
    t701 = turmas.find((t: any) => t.nome === "701").id;
    t801 = turmas.find((t: any) => t.nome === "801").id;
    const alunos = (await call("GET", "/coord/alunos?situacao=todos", { token: coord })).json.itens;
    for (const a of alunos) ids[a.nome] = a.id;
    assert.equal(alunos.length, 5);
  });

  test("rejeita arquivo que não é PDF", async () => {
    const b = "----x";
    const payload = Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="arquivo"; filename="a.pdf"\r\nContent-Type: application/pdf\r\n\r\nnao sou pdf\r\n--${b}--\r\n`);
    const r = await call("POST", "/coord/importacoes", { token: coord, payload, headers: { "content-type": `multipart/form-data; boundary=${b}` } });
    assert.equal(r.status, 400);
  });

  test("cria professores: usuário sugerido e senha = data de nascimento", async () => {
    const r = await call("POST", "/coord/professores", { token: coord, body: { nome: "Maria da Silva Souza", nascimento: "05/03/1985", turma_ids: [t701] } });
    assert.equal(r.status, 201);
    assert.equal(r.json.usuario, "maria.souza");
    const r2 = await call("POST", "/coord/professores", { token: coord, body: { nome: "Maria Souza", nascimento: "10/10/1980", turma_ids: [t701, t801] } });
    assert.equal(r2.json.usuario, "maria.souza2"); // nome repetido ganha número

    assert.equal((await login("maria.souza", "05/03/1985")).status, 200);
    prof = (await login("maria.souza", "05031985")).token;
    assert.ok(prof);
    assert.equal((await login("maria.souza", "06/03/1985")).status, 401);
    prof2 = (await login("Maria.Souza2", "10-10-1980")).token;
    assert.ok(prof2);
    const ruim = await call("POST", "/coord/professores", { token: coord, body: { nome: "Joao Teste", nascimento: "31/02/1990" } });
    assert.equal(ruim.status, 400);
  });

  test("professor não acessa a coordenação; só vê as turmas liberadas", async () => {
    assert.equal((await call("GET", "/coord/painel", { token: prof })).status, 403);
    const minhas = (await call("GET", "/turmas", { token: prof })).json;
    assert.deepEqual(minhas.map((t: any) => t.nome), ["701"]);
    assert.equal((await call("GET", `/chamadas?turma_id=${t801}&data=${SEG}`, { token: prof })).status, 403);
  });

  test("chamada: valida lista completa, data futura e grava por cima", async () => {
    const lista = (await call("GET", `/chamadas?turma_id=${t701}&data=${SEG}`, { token: prof })).json;
    assert.equal(lista.alunos.length, 3);
    assert.equal(lista.lancada, false);

    const montar = (st: Record<string, "P" | "F" | "J">) => lista.alunos.map((a: any) => ({ aluno_id: a.id, status: st[a.nome] ?? "P" }));
    const incompleta = await call("PUT", "/chamadas", { token: prof, body: { turma_id: t701, data: SEG, presencas: montar({}).slice(1) } });
    assert.equal(incompleta.status, 400);
    const futura = await call("PUT", "/chamadas", { token: prof, body: { turma_id: t701, data: "2999-01-01", presencas: montar({}) } });
    assert.equal(futura.status, 400);

    const ok = await call("PUT", "/chamadas", { token: prof, body: { turma_id: t701, data: SEG, presencas: montar({ "BRUNO HENRIQUE DE LIMA": "F", "CAUA EXEMPLO ROCHA": "J" }) } });
    assert.equal(ok.status, 200);
    assert.deepEqual(ok.json.resumo, { P: 1, F: 1, J: 1 });

    // corrige: Bruno agora presente
    const corr = await call("PUT", "/chamadas", { token: prof, body: { turma_id: t701, data: SEG, presencas: montar({ "CAUA EXEMPLO ROCHA": "J" }) } });
    assert.deepEqual(corr.json.resumo, { P: 2, F: 0, J: 1 });
    const de_novo = (await call("GET", `/chamadas?turma_id=${t701}&data=${SEG}`, { token: prof })).json;
    assert.equal(de_novo.lancada, true);
    assert.equal(de_novo.alunos.find((a: any) => a.nome === "BRUNO HENRIQUE DE LIMA").status, "P");
    assert.equal((await db.query("select * from chamadas where turma_id = $1", [t701])).length, 1); // não duplicou

    // terça: Bruno falta e Eduardo (801) é de outro professor
    const l2 = (await call("GET", `/chamadas?turma_id=${t701}&data=${TER}`, { token: prof })).json;
    await call("PUT", "/chamadas", { token: prof, body: { turma_id: t701, data: TER, presencas: l2.alunos.map((a: any) => ({ aluno_id: a.id, status: a.nome.startsWith("BRUNO") ? "F" : "P" })) } });
  });

  test("segundo professor na mesma turma e dia: as duas chamadas valem", async () => {
    const lista = (await call("GET", `/chamadas?turma_id=${t701}&data=${SEG}`, { token: prof2 })).json;
    assert.equal(lista.lancada, false);
    assert.equal(lista.outras_chamadas.length, 1); // vê que o colega já lançou
    await call("PUT", "/chamadas", { token: prof2, body: { turma_id: t701, data: SEG, presencas: lista.alunos.map((a: any) => ({ aluno_id: a.id, status: a.nome.startsWith("ANA") ? "F" : "P" })) } });
    const rel = (await call("GET", `/turmas/${t701}/relatorio-semanal?data=${SEG}`, { token: prof })).json;
    const ana = rel.alunos.find((a: any) => a.nome.startsWith("ANA"));
    assert.equal(ana.celulas[SEG], null); // divergência sem decisão da coordenação conta como não lançado
  });

  test("relatório semanal: segunda a sexta, totais e quem lançou", async () => {
    const rel = (await call("GET", `/turmas/${t701}/relatorio-semanal?data=${TER}`, { token: prof })).json;
    assert.equal(rel.inicio, SEG);
    assert.equal(rel.fim, "2026-12-18");
    assert.equal(rel.dias.length, 5);
    assert.equal(rel.dias[0].lancada, true);
    assert.deepEqual(rel.dias[0].professores.sort(), ["Maria Souza", "Maria da Silva Souza"].sort());
    const bruno = rel.alunos.find((a: any) => a.nome.startsWith("BRUNO"));
    assert.equal(bruno.celulas[SEG], "P");
    assert.equal(bruno.celulas[TER], "F");
    assert.equal(bruno.faltas, 1);
    assert.equal(rel.resumo.dias_lancados, 2);
    assert.equal((await call("GET", `/turmas/${t801}/relatorio-semanal?data=${SEG}`, { token: prof })).status, 403);
    assert.equal((await call("GET", `/turmas/${t801}/relatorio-semanal?data=${SEG}`, { token: coord })).status, 200);
  });

  test("painel: quem lançou e quem não lançou no dia", async () => {
    const p = (await call("GET", `/coord/painel?data=${SEG}`, { token: coord })).json;
    assert.equal(p.util, true);
    const maria = p.professores.find((x: any) => x.nome === "Maria da Silva Souza");
    const maria2 = p.professores.find((x: any) => x.nome === "Maria Souza");
    assert.equal(maria.status, "ok");
    assert.equal(maria2.status, "parcial"); // lançou 701, faltou 801
    assert.equal(p.kpis.esperadas, 3);
    assert.equal(p.kpis.lancadas, 2);
    assert.equal(p.kpis.pendentes, 1);
    assert.ok(p.alunos_atencao.length >= 0);

    const sab = (await call("GET", `/coord/painel?data=${SAB}`, { token: coord })).json;
    assert.equal(sab.util, false);
    assert.equal(sab.motivo, "Fim de semana");
    assert.ok(sab.professores.every((x: any) => x.status === "sem_aula"));
  });

  test("dia sem aula (feriado) vira dia não letivo no painel", async () => {
    assert.equal((await call("POST", "/coord/dias-sem-aula", { token: coord, body: { data: TER, motivo: "Recesso" } })).status, 201);
    const p = (await call("GET", `/coord/painel?data=${TER}`, { token: coord })).json;
    assert.equal(p.util, false);
    assert.equal(p.motivo, "Recesso");
    await call("DELETE", `/coord/dias-sem-aula/${TER}`, { token: coord });
    assert.equal((await call("GET", `/coord/painel?data=${TER}`, { token: coord })).json.util, true);
  });

  test("ATUALIZAÇÃO TRIMESTRAL: aluno que sai, muda de turma ou entra — e a frequência antiga NÃO se perde", async () => {
    // lança também em 801 para o Eduardo (que vai sair da lista)
    const r801 = await call("GET", `/chamadas?turma_id=${t801}&data=${SEG}`, { token: prof2 });
    assert.equal(r801.status, 200, JSON.stringify(r801.json));
    const l801 = r801.json;
    await call("PUT", "/chamadas", { token: prof2, body: { turma_id: t801, data: SEG, presencas: l801.alunos.map((a: any) => ({ aluno_id: a.id, status: a.nome.startsWith("EDUARDO") ? "F" : "P" })) } });
    const presencasAntes = (await db.query<{ n: number }>("select count(*)::int as n from presencas"))[0].n;

    const up = await call("POST", "/coord/importacoes", { token: coord, ...pdfUpload("lista2.pdf") });
    assert.equal(up.status, 201);
    const r = up.json.resumo;
    assert.equal(r.novos, 1); // Fernanda
    assert.equal(r.movidos, 1); // Bruno: 701 → 801
    assert.equal(r.inativados, 1); // Eduardo saiu
    assert.equal(r.mantidos, 3);
    assert.deepEqual(up.json.detalhes.inativados.map((x: any) => x.nome), ["EDUARDO JOSÉ MACHADO"]);

    const ok = await call("POST", `/coord/importacoes/${up.json.id}/confirmar`, { token: coord, body: { escopo: "turmas_do_pdf" } });
    assert.equal(ok.status, 200);
    assert.equal((await call("POST", `/coord/importacoes/${up.json.id}/confirmar`, { token: coord, body: {} })).status, 400, "não aplica duas vezes");

    // 1) nenhuma presença foi apagada
    assert.equal((await db.query<{ n: number }>("select count(*)::int as n from presencas"))[0].n, presencasAntes);
    // 2) Eduardo continua no banco, inativo, com a falta guardada
    const [edu] = await db.query<any>("select ativo, saida_em from alunos where id = $1", [ids["EDUARDO JOSÉ MACHADO"]]);
    assert.equal(edu.ativo, false);
    assert.ok(edu.saida_em);
    const faltaEdu = await db.query("select p.status from presencas p where p.aluno_id = $1", [ids["EDUARDO JOSÉ MACHADO"]]);
    assert.deepEqual(faltaEdu.map((x: any) => x.status), ["F"]);
    // 3) relatório da semana em 801 ainda mostra o Eduardo (tem registro), e Bruno agora é de 801
    const rel801 = (await call("GET", `/turmas/${t801}/relatorio-semanal?data=${SEG}`, { token: coord })).json;
    const nomes801 = rel801.alunos.map((a: any) => a.nome);
    assert.ok(nomes801.includes("EDUARDO JOSÉ MACHADO"));
    assert.equal(rel801.alunos.find((a: any) => a.nome.startsWith("EDUARDO")).ativo, false);
    assert.ok(nomes801.includes("BRUNO HENRIQUE DE LIMA"));
    // 4) a frequência do Bruno de quando ele era do 701 continua no relatório do 701
    const rel701 = (await call("GET", `/turmas/${t701}/relatorio-semanal?data=${SEG}`, { token: coord })).json;
    const brunoAntigo = rel701.alunos.find((a: any) => a.nome.startsWith("BRUNO"));
    assert.ok(brunoAntigo, "Bruno precisa continuar no relatório do 701 da semana em que era dessa turma");
    assert.equal(brunoAntigo.celulas[SEG], "P");
    assert.equal(brunoAntigo.celulas[TER], "F");
    // 5) Fernanda entrou. Em um dia NOVO a chamada do 701 lista só os alunos ativos (sem o Bruno, que mudou de turma)...
    const nova = (await call("GET", `/chamadas?turma_id=${t701}&data=2026-12-16`, { token: prof })).json;
    assert.deepEqual(nova.alunos.map((a: any) => a.nome), ["ANA CLARA OLIVEIRA SOUZA", "CAUA EXEMPLO ROCHA", "FERNANDA LOPES"]);
    // ...mas a chamada de terça, já lançada, continua mostrando o Bruno com a falta que ele tinha (histórico preservado)
    const antiga = (await call("GET", `/chamadas?turma_id=${t701}&data=${TER}`, { token: prof })).json;
    assert.equal(antiga.alunos.find((a: any) => a.nome.startsWith("BRUNO")).status, "F");
  });

  test("escopo 'escola_toda' inativa mais; o padrão protege as turmas fora do PDF", async () => {
    // simula um PDF só com a 701: no padrão a 801 não é tocada
    const up = await call("POST", "/coord/importacoes", { token: coord, ...pdfUpload("lista2.pdf") });
    const padrao = (await call("GET", `/coord/importacoes/${up.json.id}?escopo=turmas_do_pdf`, { token: coord })).json;
    const toda = (await call("GET", `/coord/importacoes/${up.json.id}?escopo=escola_toda`, { token: coord })).json;
    assert.equal(padrao.resumo.inativados, 0);
    assert.ok(toda.resumo.inativados >= padrao.resumo.inativados);
    await call("POST", `/coord/importacoes/${up.json.id}/cancelar`, { token: coord });
  });

  test("aluno reaparece na lista: é reativado, sem duplicar", async () => {
    const antes = (await call("GET", "/coord/alunos?situacao=todos&limite=500", { token: coord })).json.total;
    const r = await call("PATCH", `/coord/alunos/${ids["EDUARDO JOSÉ MACHADO"]}`, { token: coord, body: { ativo: true, turma_id: t801 } });
    assert.equal(r.status, 200);
    const depois = (await call("GET", "/coord/alunos?situacao=todos&limite=500", { token: coord })).json.total;
    assert.equal(depois, antes);
    const [e] = await db.query<any>("select ativo, saida_em from alunos where id = $1", [ids["EDUARDO JOSÉ MACHADO"]]);
    assert.equal(e.ativo, true);
    assert.equal(e.saida_em, null);
  });

  test("desativar professor derruba o acesso na hora, sem apagar o histórico", async () => {
    const lista = (await call("GET", "/coord/professores", { token: coord })).json;
    const id = lista.find((p: any) => p.usuario === "maria.souza").id;
    assert.equal((await call("PATCH", `/coord/professores/${id}`, { token: coord, body: { ativo: false } })).status, 200);
    assert.equal((await call("GET", "/turmas", { token: prof })).status, 401); // mesmo token ainda válido
    assert.equal((await login("maria.souza", "05031985")).status, 401);
    assert.ok((await db.query("select 1 from chamadas where professor_id = $1", [id])).length > 0);
    await call("PATCH", `/coord/professores/${id}`, { token: coord, body: { ativo: true } });
  });

  test("redefinir senha do professor e trocar a senha da coordenação", async () => {
    const lista = (await call("GET", "/coord/professores", { token: coord })).json;
    const id = lista.find((p: any) => p.usuario === "maria.souza2").id;
    await call("PATCH", `/coord/professores/${id}`, { token: coord, body: { nascimento: "11/11/1981" } });
    assert.equal((await login("maria.souza2", "10/10/1980")).status, 401);
    assert.equal((await login("maria.souza2", "11/11/1981")).status, 200);

    assert.equal((await call("POST", "/me/senha", { token: coord, body: { atual: "ERRADA", nova: "NovaSenha123" } })).status, 400);
    assert.equal((await call("POST", "/me/senha", { token: coord, body: { atual: "GSE", nova: "curta" } })).status, 400);
    assert.equal((await call("POST", "/me/senha", { token: coord, body: { atual: "GSE", nova: "NovaSenha123" } })).status, 200);
    assert.equal((await login("coordenacao", "GSE")).status, 401);
    assert.equal((await login("coordenacao", "NovaSenha123")).status, 200);
  });
});

describe("formato real do relatório da escola: matrícula, série, turno e cancelados", () => {
  let coord: string;

  test("importa: turmas com série/turno, nome longo inteiro, cancelados e transferidos não entram", async () => {
    coord = (await login("coordenacao", "NovaSenha123")).token; // senha trocada no teste anterior
    const r = await call("POST", "/coord/importacoes", { token: coord, ...pdfUpload("relatorio.pdf") });
    assert.equal(r.status, 201);
    assert.equal(r.json.estrategia, "relatorio");
    assert.equal(r.json.anoLetivo, 2027);
    // linhas no PDF (total) e quantas delas são de quem saiu
    assert.deepEqual(r.json.turmas.map((t: any) => [t.nome, t.serie, t.turno, t.total, t.saidas]), [["601", "6º Ano", "MATUTINO", 4, 1], ["11", "1º Ano", "VESPERTINO", 2, 1]]);
    assert.equal(r.json.resumo.novos, 4); // Ana, Bruno, Diogo (601) e Elisa (11)
    assert.equal(r.json.resumo.ignoradosSaidos, 2); // Carla e Fabio saíram antes e nunca estiveram no sistema

    const ok = await call("POST", `/coord/importacoes/${r.json.id}/confirmar`, { token: coord, body: {} });
    assert.equal(ok.status, 200);

    const turmas = (await call("GET", "/coord/turmas", { token: coord })).json;
    const t601 = turmas.find((t: any) => t.nome === "601");
    assert.equal(t601.serie, "6º Ano");
    assert.equal(t601.turno, "MATUTINO");
    assert.equal(t601.ano_letivo, 2027);
    assert.equal(t601.alunos, 3);

    const lista = (await call("GET", `/coord/alunos?turma_id=${t601.id}`, { token: coord })).json.itens;
    assert.deepEqual(lista.map((a: any) => a.matricula).sort(), ["90000001", "90000002", "90000004"]);
    assert.ok(lista.some((a: any) => a.nome === "BRUNO EXEMPLO DE OLIVEIRA SANTOS PEREIRA COSTA JUNIOR"));
  });

  test("importar o MESMO arquivo de novo não duplica nem altera nada", async () => {
    const antes = (await db.query<{ n: number }>("select count(*)::int as n from alunos"))[0].n;
    const r = await call("POST", "/coord/importacoes", { token: coord, ...pdfUpload("relatorio.pdf") });
    assert.equal(r.json.resumo.novos, 0);
    assert.equal(r.json.resumo.mantidos, 4);
    assert.equal(r.json.resumo.movidos, 0);
    assert.equal(r.json.resumo.inativados, 0);
    await call("POST", `/coord/importacoes/${r.json.id}/confirmar`, { token: coord, body: {} });
    assert.equal((await db.query<{ n: number }>("select count(*)::int as n from alunos"))[0].n, antes);
  });

  test("aluno ativo que o PDF passa a marcar como CANCELOU é desativado com a data do PDF, sem apagar nada", async () => {
    // Carla estava ativa no sistema (entrou por cadastro manual) e tem frequência lançada
    const [t601] = await db.query<{ id: string }>("select id from turmas where nome_norm = '601'");
    const [carla] = await db.query<{ id: string }>(
      "insert into alunos (nome, nome_norm, matricula, turma_id) values ('CARLA TESTE LIMA', 'CARLA TESTE LIMA', '90000003', $1) returning id",
      [t601.id],
    );
    const [prof] = await db.query<{ id: string }>("select id from usuarios where tipo = 'professor' limit 1");
    const [cham] = await db.query<{ id: string }>("insert into chamadas (turma_id, data, professor_id) values ($1, '2026-12-01', $2) returning id", [t601.id, prof.id]);
    await db.query("insert into presencas (chamada_id, aluno_id, status) values ($1, $2, 'F')", [cham.id, carla.id]);

    const r = await call("POST", "/coord/importacoes", { token: coord, ...pdfUpload("relatorio.pdf") });
    assert.equal(r.json.resumo.saidos, 1);
    assert.deepEqual(r.json.detalhes.saidos.map((x: any) => [x.nome, x.situacao, x.saida]), [["CARLA TESTE LIMA", "CANCELOU", "2027-01-31"]]);
    await call("POST", `/coord/importacoes/${r.json.id}/confirmar`, { token: coord, body: {} });

    const [c] = await db.query<any>("select ativo, saida_em from alunos where id = $1", [carla.id]);
    assert.equal(c.ativo, false);
    assert.equal(c.saida_em, "2027-01-31");
    assert.equal((await db.query("select 1 from presencas where aluno_id = $1", [carla.id])).length, 1, "a falta antiga continua guardada");
  });

  test("histórico de importações registra o que foi aplicado", async () => {
    const h = (await call("GET", "/coord/importacoes", { token: coord })).json;
    assert.ok(h.some((i: any) => i.status === "aplicada" && i.resumo));
  });
});

describe("coordenação age como professor (motivo obrigatório)", () => {
  const DIA = "2026-12-11";
  let coord: string;
  let prof: string;
  let profId: string;
  let turma: string;

  test("prepara professor com a turma 701", async () => {
    coord = (await login("coordenacao", "NovaSenha123")).token; // senha trocada em teste anterior
    turma = (await call("GET", "/coord/turmas", { token: coord })).json.find((t: any) => t.nome === "701").id;
    const r = await call("POST", "/coord/professores", { token: coord, body: { nome: "Carlos Agir Teste", nascimento: "01/02/1990", turma_ids: [turma] } });
    profId = r.json.id;
    prof = (await login("carlos.teste", "01021990")).token;
    assert.ok(prof);
  });

  test("sem motivo (ou sem professor) a coordenação não lança", async () => {
    const lista = (await call("GET", `/chamadas?turma_id=${turma}&data=${DIA}&professor_id=${profId}`, { token: coord })).json;
    const presencas = lista.alunos.map((a: any) => ({ aluno_id: a.id, status: "P" }));
    assert.equal((await call("PUT", "/chamadas", { token: coord, body: { turma_id: turma, data: DIA, presencas } })).status, 400);
    assert.equal((await call("PUT", "/chamadas", { token: coord, body: { turma_id: turma, data: DIA, presencas, professor_id: profId } })).status, 400);
    assert.equal((await call("PUT", "/chamadas", { token: coord, body: { turma_id: turma, data: DIA, presencas, professor_id: profId, motivo: "ok" } })).status, 400);
    assert.equal((await call("GET", `/chamadas?turma_id=${turma}&data=${DIA}`, { token: coord })).status, 400);
  });

  test("com motivo, lança em nome do professor e fica registrado", async () => {
    const lista = (await call("GET", `/chamadas?turma_id=${turma}&data=${DIA}&professor_id=${profId}`, { token: coord })).json;
    assert.equal(lista.professor.id, profId);
    const presencas = lista.alunos.map((a: any, i: number) => ({ aluno_id: a.id, status: i === 0 ? "F" : i === 1 ? "J" : "P", observacao: i === 1 ? "Atestado" : null }));
    const r = await call("PUT", "/chamadas", { token: coord, body: { turma_id: turma, data: DIA, presencas, professor_id: profId, motivo: "Professor sem acesso à internet" } });
    assert.equal(r.status, 200);
    assert.deepEqual(r.json.resumo, { P: 1, F: 1, J: 1 });

    // aparece como chamada do professor, marcada como feita pela coordenação
    const dele = (await call("GET", `/chamadas?turma_id=${turma}&data=${DIA}`, { token: prof })).json;
    assert.equal(dele.lancada, true);
    assert.equal(dele.lancada_por_coordenacao.motivo, "Professor sem acesso à internet");
    const painel = (await call("GET", `/coord/painel?data=${DIA}`, { token: coord })).json;
    const t = painel.professores.find((p: any) => p.id === profId).turmas[0];
    assert.equal(t.lancada, true);
    assert.equal(t.por_coordenacao, true);
    const [{ n }] = await db.query<{ n: number }>("select count(*)::int as n from chamada_logs");
    assert.equal(n, 1);
  });

  test("professor não consegue agir por outro professor", async () => {
    const outro = await call("GET", `/chamadas?turma_id=${turma}&data=${DIA}&professor_id=${profId}`, { token: prof });
    assert.equal(outro.status, 200);
    assert.equal(outro.json.professor, null); // ignora o parâmetro: continua sendo a chamada dele mesmo
  });

  test("relatório do dia lista faltas e justificadas por turma", async () => {
    const r = await call("GET", `/coord/relatorio-dia?data=${DIA}`, { token: coord });
    assert.equal(r.status, 200);
    const t = r.json.turmas.find((x: any) => x.nome === "701");
    assert.equal(t.lancada, true);
    assert.equal(t.presentes, 1);
    assert.equal(t.faltas.length, 1);
    assert.equal(t.justificadas[0].observacao, "Atestado");
    assert.deepEqual(t.por_coordenacao, ["Coordenação"]);
    assert.equal(r.json.turmas.find((x: any) => x.nome === "801").lancada, false);
    assert.equal((await call("GET", `/coord/relatorio-dia?data=${DIA}`, { token: prof })).status, 403);
  });
});

describe("relatório do dia para o professor", () => {
  test("professor vê só as turmas dele; coordenação vê todas", async () => {
    const prof = (await login("carlos.teste", "01021990")).token;
    const r = await call("GET", "/relatorio-dia?data=2026-12-11", { token: prof });
    assert.equal(r.status, 200);
    assert.deepEqual(r.json.turmas.map((t: any) => t.nome), ["701"]);
    const coord = (await login("coordenacao", "NovaSenha123")).token;
    const c = await call("GET", "/relatorio-dia?data=2026-12-11", { token: coord });
    assert.ok(c.json.turmas.length >= 2);
    assert.equal((await call("GET", "/relatorio-dia")).status, 401);
  });
});

describe("ficha de frequência do aluno", () => {
  test("mostra dia a dia, totais e dados da turma", async () => {
    const coord = (await login("coordenacao", "NovaSenha123")).token;
    const alunos = (await call("GET", "/coord/alunos?situacao=todos&limite=500", { token: coord })).json.itens;
    // quem faltou em 11/12 (lançado em "agir como"): o primeiro aluno da turma 701 por ordem de nome
    const f = await call("GET", `/coord/alunos/${alunos.find((a: any) => a.turma === "701" && a.nome.startsWith("ANA")).id}/frequencia?de=2026-12-07&ate=2026-12-18`, { token: coord });
    assert.equal(f.status, 200);
    assert.equal(f.json.aluno.turma.nome, "701");
    const dia = f.json.dias.find((d: any) => d.data === "2026-12-11");
    assert.ok(["F", "J", "P"].includes(dia.status));
    assert.equal(dia.por_coordenacao, true);
    assert.ok(f.json.resumo.dias_letivos >= 1);
    assert.ok(f.json.dias.every((d: any) => d.data >= "2026-12-07" && d.data <= "2026-12-18"));
    assert.equal(f.json.dias.some((d: any) => d.data === "2026-12-12"), false); // sábado sem lançamento não aparece
    assert.equal((await call("GET", `/coord/alunos/${f.json.aluno.id}/frequencia?de=2026-12-18&ate=2026-12-07`, { token: coord })).status, 400);
    assert.equal((await call("GET", `/coord/alunos/${f.json.aluno.id}/frequencia`, {})).status, 401);
  });
});

describe("e-mail e matéria do professor", () => {
  test("grava, edita e só a coordenação enxerga", async () => {
    const coord = (await login("coordenacao", "NovaSenha123")).token;
    const r = await call("POST", "/coord/professores", { token: coord, body: { nome: "Professor Materia Teste", nascimento: "01/02/1990", email: "p@exemplo.com", disciplina: "MATEMATICA" } });
    assert.equal(r.status, 201);
    const get = async () => (await call("GET", "/coord/professores", { token: coord })).json.find((p: any) => p.id === r.json.id);
    assert.equal((await get()).email, "p@exemplo.com");
    assert.equal((await get()).disciplina, "MATEMATICA");
    assert.equal((await call("PATCH", `/coord/professores/${r.json.id}`, { token: coord, body: { disciplina: "FISICA" } })).status, 200);
    assert.equal((await get()).disciplina, "FISICA");
    assert.equal((await get()).email, "p@exemplo.com"); // não mexido
    await call("PATCH", `/coord/professores/${r.json.id}`, { token: coord, body: { email: "" } });
    assert.equal((await get()).email, null);
    const prof = await login(r.json.usuario, "01021990");
    assert.equal((await call("GET", "/coord/professores", { token: prof.token })).status, 403);
  });
});

describe("divergências entre professores", () => {
  test("detalha quem registrou o quê e lista os dias divergentes", async () => {
    const coord = (await login("coordenacao", "NovaSenha123")).token;
    const turmas = (await call("GET", "/coord/turmas", { token: coord })).json;
    const t = turmas.find((x: any) => x.nome === "701");
    const mk = async (nome: string, nasc: string, disc: string) =>
      (await call("POST", "/coord/professores", { token: coord, body: { nome, nascimento: nasc, disciplina: disc, turma_ids: [t.id] } })).json;
    const p1 = await mk("Professor Divergente Um", "01/01/1980", "INGLES");
    const p2 = await mk("Professor Divergente Dois", "02/02/1980", "FISICA");
    const tok1 = (await login(p1.usuario, "01011980")).token;
    const tok2 = (await login(p2.usuario, "02021980")).token;
    const data = "2026-12-14";
    const ficha = (await call("GET", `/chamadas?turma_id=${t.id}&data=${data}`, { token: tok1 })).json;
    const alvo = ficha.alunos[0];
    const itens = (st: string) => ficha.alunos.map((a: any) => ({ aluno_id: a.id, status: a.id === alvo.id ? st : "P" }));
    assert.equal((await call("PUT", "/chamadas", { token: tok1, body: { turma_id: t.id, data, presencas: itens("P") } })).status, 200);
    assert.equal((await call("PUT", "/chamadas", { token: tok2, body: { turma_id: t.id, data, presencas: itens("F") } })).status, 200);
    const d = (await call("GET", `/coord/divergencias?de=${data}&ate=${data}`, { token: coord })).json;
    const it = d.itens.find((x: any) => x.aluno_id === alvo.id);
    assert.ok(it);
    assert.ok(it.registros.length >= 2);
    assert.ok(["F", "P"].every((x) => it.registros.some((r: any) => r.status === x)));
    assert.ok(it.registros.some((r: any) => r.disciplina === "INGLES"));
    const f = (await call("GET", `/coord/alunos/${alvo.id}/frequencia?de=${data}&ate=${data}`, { token: coord })).json;
    assert.equal(f.dias[0].status, "*");
    assert.ok(f.dias[0].registros.length >= 2);
    assert.equal((await call("GET", `/coord/divergencias`, { token: tok1 })).status, 403);

    // coordenação decide: o registro dos professores continua, mas o status final passa a valer
    assert.equal((await call("POST", "/coord/divergencias/resolver", { token: coord, body: { aluno_id: alvo.id, data, status: "P", motivo: "ab" } })).status, 400); // motivo curto
    assert.equal((await call("POST", "/coord/divergencias/resolver", { token: tok1, body: { aluno_id: alvo.id, data, status: "P", motivo: "Aluno estava na escola" } })).status, 403);
    assert.equal((await call("POST", "/coord/divergencias/resolver", { token: coord, body: { aluno_id: alvo.id, data, status: "P", motivo: "Aluno estava na escola" } })).status, 200);
    const d2 = (await call("GET", `/coord/divergencias?de=${data}&ate=${data}`, { token: coord })).json;
    const it2 = d2.itens.find((x: any) => x.aluno_id === alvo.id);
    assert.equal(it2.resolucao.status, "P");
    assert.ok(it2.registros.some((r: any) => r.status === "F")); // registro do professor não é apagado
    const f2 = (await call("GET", `/coord/alunos/${alvo.id}/frequencia?de=${data}&ate=${data}`, { token: coord })).json;
    assert.equal(f2.dias[0].status, "P");
    assert.equal(f2.dias[0].resolucao.status, "P");
    const sem = (await call("GET", `/turmas/${t.id}/relatorio-semanal?data=${data}`, { token: coord })).json;
    assert.equal(sem.alunos.find((a: any) => a.id === alvo.id).celulas[data], "P");
    assert.equal((await call("POST", "/coord/divergencias/desfazer", { token: coord, body: { aluno_id: alvo.id, data } })).status, 200);
    const sem2 = (await call("GET", `/turmas/${t.id}/relatorio-semanal?data=${data}`, { token: coord })).json;
    assert.equal(sem2.alunos.find((a: any) => a.id === alvo.id).celulas[data], null);
  });
});

describe("apagar professor", () => {
  test("exige confirmação quando há histórico", async () => {
    const coord = (await login("coordenacao", "NovaSenha123")).token;
    const lista = (await call("GET", "/coord/professores", { token: coord })).json;
    const alvo = lista.find((p: any) => p.nome === "Professor Divergente Um");
    assert.equal((await call("DELETE", `/coord/professores/${alvo.id}`, { token: coord })).status, 400);
    const r = await call("DELETE", `/coord/professores/${alvo.id}?com_historico=1`, { token: coord });
    assert.equal(r.status, 200);
    assert.ok(r.json.chamadas_apagadas >= 1);
    assert.equal((await call("GET", "/coord/professores", { token: coord })).json.some((p: any) => p.id === alvo.id), false);
    assert.equal((await call("DELETE", `/coord/professores/${alvo.id}`, { token: coord })).status, 404);
  });
});
