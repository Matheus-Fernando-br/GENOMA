import assert from "node:assert/strict";
import { test } from "node:test";
import { baseDefaults, decode, encode, entriesOf, formatEntry, maskTime, nextStart, normalizeTime, scheduleLines, sortEntries } from "../src/reports/cronograma/schedule.ts";

test("codifica e decodifica uma linha", () => {
  const e = { start: "07:00", end: "12:30", text: "AULA GENOMA" };
  assert.deepEqual(decode(encode(e)), e);
  assert.deepEqual(decode("20:00||JANTAR/LANCHE"), { start: "20:00", end: "", text: "JANTAR/LANCHE" });
  assert.equal(decode("08:00||A | B").text, "A | B"); // o texto pode conter o separador
});

test("formata como no modelo da psicologia", () => {
  assert.equal(formatEntry({ start: "07:00", end: "12:30", text: "aula genoma" }), "07:00 às 12:30 - AULA GENOMA");
  assert.equal(formatEntry({ start: "21:00", end: "", text: "dormir" }), "21:00 - DORMIR");
  assert.equal(formatEntry({ start: "", end: "", text: "livre" }), "LIVRE");
});

test("ordena por horário e ignora linhas sem atividade", () => {
  const lines = scheduleLines(["21:00||DORMIR", "07:00|12:30|AULA GENOMA", "10:00||", "13:00|13:30|ALMOÇO", "||SEM HORÁRIO"]);
  assert.deepEqual(lines, ["07:00 às 12:30 - AULA GENOMA", "13:00 às 13:30 - ALMOÇO", "21:00 - DORMIR", "SEM HORÁRIO"]);
});

test("ordenação é estável para horários iguais", () => {
  const sorted = sortEntries([
    { start: "08:00", end: "", text: "B" },
    { start: "08:00", end: "", text: "A" },
  ]);
  assert.deepEqual(sorted.map((e) => e.text), ["B", "A"]);
});

test("próximo horário sugerido", () => {
  assert.equal(nextStart([]), "07:00");
  assert.equal(nextStart(entriesOf(["07:00|12:30|AULA"])), "12:30");
  assert.equal(nextStart(entriesOf(["21:00||DORMIR"])), "21:00");
});

test("modelo-base tem os cinco dias", () => {
  const d = baseDefaults();
  assert.deepEqual(Object.keys(d), ["seg", "ter", "qua", "qui", "sex"]);
  d.seg.push("x");
  assert.notEqual(d.seg.length, d.ter.length); // dias independentes
});

test("máscara de horário ao digitar", () => {
  assert.equal(maskTime("1"), "1");
  assert.equal(maskTime("13"), "13");
  assert.equal(maskTime("133"), "13:3");
  assert.equal(maskTime("930"), "9:30");
  assert.equal(maskTime("1330"), "13:30");
  assert.equal(maskTime("13:30"), "13:30");
  assert.equal(maskTime("ab12cd345"), "12:34");
});

test("normaliza o horário ao sair do campo", () => {
  assert.equal(normalizeTime("9"), "09:00");
  assert.equal(normalizeTime("14"), "14:00");
  assert.equal(normalizeTime("930"), "09:30");
  assert.equal(normalizeTime("13:3"), "13:30");
  assert.equal(normalizeTime("9:30"), "09:30");
  assert.equal(normalizeTime(maskTime("930")), "09:30"); // o que a máscara mostra é o que a normalização entende
  assert.equal(normalizeTime("1330"), "13:30");
  assert.equal(normalizeTime("24:00"), "");
  assert.equal(normalizeTime("12:75"), "");
  assert.equal(normalizeTime(""), "");
});
