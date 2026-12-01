import assert from "node:assert/strict";
import { test } from "node:test";
import { scanItf } from "../src/lib/barcode-scan.ts";
import {
  formatLinhaDigitavel,
  isAcceptedItf,
  isBoletoBancario,
  isBoletoConvenio,
  linhaDigitavel,
  valorBoleto,
} from "../src/lib/boleto.ts";

// Vetores gerados por uma implementação independente (Python) e conferidos contra um boleto real.
const BANCARIO = "23796987600000450903456789012345678901234567";
const LINHA = "23793456778901234567789012345677698760000045090";
const CONVENIO = "81650000012345678901234567890123456789012345";

test("boleto bancário: dígito verificador", () => {
  assert.equal(isBoletoBancario(BANCARIO), true);
  const wrong = BANCARIO.slice(0, 20) + (BANCARIO[20] === "0" ? "1" : "0") + BANCARIO.slice(21);
  assert.equal(isBoletoBancario(wrong), false);
  assert.equal(isBoletoBancario(BANCARIO.slice(0, 43)), false);
});

test("boleto bancário: linha digitável e valor", () => {
  assert.equal(linhaDigitavel(BANCARIO), LINHA);
  assert.equal(formatLinhaDigitavel(LINHA), "23793.45677 89012.345677 89012.345677 6 98760000045090");
  assert.equal(valorBoleto(BANCARIO), 450.9);
  assert.equal(linhaDigitavel(BANCARIO.slice(0, 43) + "0"), null);
});

test("boleto de convênio e aceitação de ITF", () => {
  assert.equal(isBoletoConvenio(CONVENIO), true);
  assert.equal(isAcceptedItf(CONVENIO), true);
  assert.equal(isAcceptedItf("12345678"), false); // sem dígito verificador conferível: nunca aceito
});

/* ----------------------------------------------------------------- imagens sintéticas */

const ITF = ["nnwwn", "wnnnw", "nwnnw", "wwnnn", "nnwnw", "wnwnn", "nwwnn", "nnnww", "wnnwn", "nwnwn"];

/** Sequência de larguras (em módulos) do código ITF: [barra, espaço, barra, ...]. */
function itfWidths(digits: string, wide: number): number[] {
  const w: number[] = [1, 1, 1, 1];
  for (let i = 0; i < digits.length; i += 2) {
    for (let k = 0; k < 5; k++) {
      w.push(ITF[Number(digits[i])][k] === "w" ? wide : 1);
      w.push(ITF[Number(digits[i + 1])][k] === "w" ? wide : 1);
    }
  }
  w.push(wide, 1, 1);
  return w;
}

let seed = 12345;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const gauss = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand());

interface Opts {
  module: number;
  noise?: number;
  blur?: number;
  rotate?: boolean;
  /** elementos que imitam a moldura de uma tabela colada no início do código */
  frame?: boolean;
}

function render(digits: string, o: Opts): { gray: Uint8Array; width: number; height: number } {
  const widths = itfWidths(digits, 2.5);
  const total = widths.reduce((a, b) => a + b, 0) * o.module;
  const width = Math.ceil(total) + 200;
  const height = 160;
  const row = new Float32Array(width).fill(240);
  let x = 100;
  // linha vertical (moldura da tabela) a ~6 módulos do início, como nos boletos reais
  if (o.frame) for (let i = Math.round(100 - 6 * o.module - 3); i < Math.round(100 - 6 * o.module); i++) row[i] = 20;
  const seq = o.rotate ? [...widths].reverse() : widths;
  seq.forEach((w, i) => {
    const bar = o.rotate ? (seq.length - 1 - i) % 2 === 0 : i % 2 === 0;
    const end = x + w * o.module;
    // acumula a cobertura de cada barra no pixel (um pixel pode ser tocado por duas barras)
    if (bar) for (let px = Math.floor(x); px < Math.ceil(end); px++) row[px] -= 220 * (Math.min(end, px + 1) - Math.max(x, px));
    x = end;
  });
  // desfoque horizontal simples
  const blur = o.blur ?? 0;
  const out = new Float32Array(width);
  const r = Math.ceil(blur * 2);
  for (let i = 0; i < width; i++) {
    let sum = 0;
    let wsum = 0;
    for (let k = -r; k <= r; k++) {
      const wgt = blur > 0 ? Math.exp(-(k * k) / (2 * blur * blur)) : k === 0 ? 1 : 0;
      sum += row[Math.min(width - 1, Math.max(0, i + k))] * wgt;
      wsum += wgt;
    }
    out[i] = sum / wsum;
  }
  const gray = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let i = 0; i < width; i++) {
      const v = y > 20 && y < height - 20 ? out[i] : 240;
      gray[y * width + i] = Math.max(0, Math.min(255, v + (o.noise ? gauss() * o.noise : 0)));
    }
  }
  return { gray, width, height };
}

const read = (img: ReturnType<typeof render>) =>
  scanItf(img.gray, img.width, img.height, { accept: isAcceptedItf }).map((h) => h.text);

test("lê ITF limpo, com barras de 1,6 px", () => {
  assert.deepEqual(read(render(BANCARIO, { module: 1.6 })), [BANCARIO]);
});

test("lê ITF com desfoque, ruído e moldura colada no início", () => {
  assert.deepEqual(read(render(BANCARIO, { module: 2, blur: 0.8, noise: 8, frame: true })), [BANCARIO]);
});

test("lê ITF de cabeça para baixo", () => {
  assert.deepEqual(read(render(BANCARIO, { module: 2, rotate: true })), [BANCARIO]);
});

test("lê boleto de convênio", () => {
  assert.deepEqual(read(render(CONVENIO, { module: 2 })), [CONVENIO]);
});

test("rejeita leitura com dígito verificador errado", () => {
  const wrong = BANCARIO.slice(0, 30) + (BANCARIO[30] === "0" ? "1" : "0") + BANCARIO.slice(31);
  assert.deepEqual(read(render(wrong, { module: 2 })), []);
});

test("não inventa números em ruído puro", () => {
  const width = 640;
  const height = 360;
  const gray = new Uint8Array(width * height);
  for (let i = 0; i < gray.length; i++) gray[i] = (rand() * 256) | 0;
  assert.deepEqual(scanItf(gray, width, height, { accept: isAcceptedItf }), []);
});
