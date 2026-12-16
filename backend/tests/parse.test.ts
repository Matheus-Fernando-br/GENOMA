import assert from "node:assert/strict";
import { test } from "node:test";
import { cabecalhoRelatorio, cabecalhoTurma, interpretarLinhas } from "../src/import/parse.ts";
import { juntarNomesQuebrados } from "../src/import/pdf.ts";

test("reconhece cabeçalhos de turma", () => {
  assert.equal(cabecalhoTurma("Turma: 701"), "701");
  assert.equal(cabecalhoTurma("TURMA 7º ANO A - MANHÃ"), "7º ANO A");
  assert.equal(cabecalhoTurma("7º ANO B"), "7º ANO B");
  assert.equal(cabecalhoTurma("801"), "801");
  assert.equal(cabecalhoTurma("8º A"), "8º A");
  assert.equal(cabecalhoTurma("Série: 1ª SÉRIE C"), "1ª SÉRIE C");
  assert.equal(cabecalhoTurma("MARIA DA SILVA"), null);
  assert.equal(cabecalhoTurma("Ano letivo: 2027"), null);
});

test("estratégia por seções: lista numerada sob o cabeçalho da turma", () => {
  const r = interpretarLinhas([
    "COLÉGIO GENOMA TIMÓTEO",
    "Lista de alunos - 1º trimestre 2027",
    "Turma: 701",
    "1 ANA CLARA OLIVEIRA SOUZA",
    "2 BRUNO HENRIQUE DE LIMA",
    "03 - CAUA EXEMPLO ROCHA",
    "Turma: 801",
    "1 DANIELA FERREIRA",
    "2 EDUARDO JOSÉ MACHADO",
    "Página 1 de 2",
  ]);
  assert.equal(r.estrategia, "secoes");
  assert.deepEqual(r.turmas.map((t) => [t.nome, t.alunos.length]), [["701", 3], ["801", 2]]);
  assert.equal(r.turmas[0].alunos[2].nome, "CAUA EXEMPLO ROCHA");
  assert.equal(r.turmas[0].alunos[0].matricula, undefined); // 1 é a ordem na lista, não matrícula
  assert.ok(r.ignoradas.includes("Página 1 de 2"));
});

test("matrícula longa vira matrícula", () => {
  const r = interpretarLinhas(["Turma: 701", "20260123 ANA CLARA OLIVEIRA"]);
  assert.deepEqual(r.turmas[0].alunos[0], { nome: "ANA CLARA OLIVEIRA", matricula: "20260123" });
});

test("estratégia por linha: turma no fim de cada linha", () => {
  const r = interpretarLinhas([
    "Matrícula Nome Turma",
    "20260001 ANA CLARA OLIVEIRA 701",
    "20260002 BRUNO HENRIQUE DE LIMA 701",
    "20260003 DANIELA FERREIRA 801",
  ]);
  assert.equal(r.estrategia, "linha");
  assert.deepEqual(r.turmas.map((t) => [t.nome, t.alunos.length]), [["701", 2], ["801", 1]]);
  assert.equal(r.turmas[1].alunos[0].matricula, "20260003");
});

test("não repete o mesmo aluno e ignora ruído", () => {
  const r = interpretarLinhas(["Turma: 701", "ANA CLARA OLIVEIRA", "ANA CLARA OLIVEIRA", "Total de alunos: 2", "BRUNO LIMA"]);
  assert.equal(r.turmas[0].alunos.length, 2);
});

test("texto sem alunos devolve resultado vazio", () => {
  const r = interpretarLinhas(["Relatório", "Página 1"]);
  assert.equal(r.estrategia, "nenhuma");
  assert.deepEqual(r.turmas, []);
});

/* Formato real do relatório "Alunos por Turma" da escola (dados fictícios). */
const REAL = [
  "Assinaturas",
  "Período: 2027",
  "Relatórios de Alunos por Turma",
  "Curso: EF Anos Finais Série: 6º Ano Turma: 601 Turno: MATUTINO Ano Letivo: 2027",
  "Professor:",
  "Nº Matrícula Nom e do aluno Assinatura",
  "1 90000001 ANA FICTICIA DA SILVA",
  "2 90000002 BRUNO EXEMPLO DE OLIVEIRA SANTOS PEREIRA",
  "3 90000003 CARLA TESTE LIMA CANCELOU - 31/01/2027",
  "Assinaturas",
  "Curso: EF Anos Iniciais Série: 1º Ano Turma: 11 Turno: VESPERTINO Ano Letivo: 2027",
  "1 90000011 ELISA EXEMPLO PINTO",
  "2 90000012 FABIO TESTE MENDES TRANSFERIDO - 17/03/2027",
  // a turma 601 continua em outra página, repetindo o cabeçalho e um aluno já listado
  "Curso: EF Anos Finais Série: 6º Ano Turma: 601 Turno: MATUTINO Ano Letivo: 2027",
  "3 90000003 CARLA TESTE LIMA CANCELOU - 31/01/2027",
  "4 90000004 DIOGO MODELO RAMOS",
];

test("cabeçalho do relatório da escola: curso, série, turma e turno", () => {
  assert.deepEqual(cabecalhoRelatorio(REAL[3]), { nome: "601", curso: "EF Anos Finais", serie: "6º Ano", turno: "MATUTINO" });
  assert.deepEqual(cabecalhoRelatorio(REAL[10]), { nome: "11", curso: "EF Anos Iniciais", serie: "1º Ano", turno: "VESPERTINO" });
  assert.equal(cabecalhoRelatorio("1 90000001 ANA FICTICIA DA SILVA"), null);
});

test("relatório da escola: turmas, matrículas, ano letivo e alunos que saíram", () => {
  const r = interpretarLinhas(REAL);
  assert.equal(r.estrategia, "relatorio");
  assert.equal(r.anoLetivo, 2027);
  assert.deepEqual(r.turmas.map((t) => [t.nome, t.serie, t.turno, t.alunos.length]), [["601", "6º Ano", "MATUTINO", 4], ["11", "1º Ano", "VESPERTINO", 2]]);
  const carla = r.turmas[0].alunos.find((a) => a.matricula === "90000003")!;
  assert.deepEqual(carla, { nome: "CARLA TESTE LIMA", matricula: "90000003", situacao: "CANCELOU", saida: "2027-01-31" });
  assert.equal(r.turmas[1].alunos[1].situacao, "TRANSFERIDO");
  assert.equal(r.turmas[0].alunos[0].situacao, undefined);
});

test("nome quebrado em duas linhas é remontado pela posição na página", () => {
  // y maior = mais acima. O número e a matrícula ficam entre as duas partes do nome.
  const linhas = [
    { y: 207, x: 38, texto: "26 90000026 MARCOS EXEMPLO CORDEIRO" },
    { y: 192.7, x: 115, texto: "PAULO HENRIQUE EXEMPLO TESTE AMARAL" },
    { y: 189, x: 38, texto: "27 90000027" },
    { y: 182.3, x: 115, texto: "DE SOUZA" },
    { y: 171, x: 38, texto: "28 90000028 PEDRO MODELO SAUMA" },
    { y: 120, x: 40, texto: "Assinaturas" }, // longe das matrículas: nunca vira parte de nome
  ];
  assert.deepEqual(juntarNomesQuebrados(linhas), [
    "26 90000026 MARCOS EXEMPLO CORDEIRO",
    "27 90000027 PAULO HENRIQUE EXEMPLO TESTE AMARAL DE SOUZA",
    "28 90000028 PEDRO MODELO SAUMA",
    "Assinaturas",
  ]);
});

test("'Assinaturas' do topo da página seguinte nunca é colado ao último nome", () => {
  const linhas = [
    { y: 100, x: 38, texto: "30 02900000 ULTIMA ALUNA DA PAGINA" },
    { y: 95, x: 40, texto: "Assinaturas" }, // mesmo bem perto, é cabeçalho e não nome
  ];
  assert.deepEqual(juntarNomesQuebrados(linhas), ["30 02900000 ULTIMA ALUNA DA PAGINA", "Assinaturas"]);
});
