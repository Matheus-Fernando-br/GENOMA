/*
 * Utilitários para o código de barras de boletos bancários (44 dígitos).
 * Estrutura: banco(3) moeda(1) DV(1) fator de vencimento(4) valor(10) campo livre(25).
 */

export function onlyDigits(text: string): string {
  return text.replace(/\D/g, "");
}

/** Módulo 10 (pesos 2,1,2,1… da direita para a esquerda). */
function mod10(digits: string): number {
  let sum = 0;
  let weight = 2;
  for (let i = digits.length - 1; i >= 0; i--) {
    const p = Number(digits[i]) * weight;
    sum += p > 9 ? p - 9 : p;
    weight = weight === 2 ? 1 : 2;
  }
  return (10 - (sum % 10)) % 10;
}

/** Módulo 11 do DV geral do código de barras (pesos 2 a 9). */
function mod11(digits: string): number {
  let sum = 0;
  let weight = 2;
  for (let i = digits.length - 1; i >= 0; i--) {
    sum += Number(digits[i]) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const dv = 11 - (sum % 11);
  return dv === 0 || dv === 10 || dv === 11 ? 1 : dv;
}

/** Módulo 11 dos blocos de arrecadação/convênio (regra FEBRABAN: resto 0 ou 1 → 0; 10 → 1). */
function mod11Convenio(digits: string): number {
  let sum = 0;
  let weight = 2;
  for (let i = digits.length - 1; i >= 0; i--) {
    sum += Number(digits[i]) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const r = sum % 11;
  return r === 0 || r === 1 ? 0 : r === 10 ? 1 : 11 - r;
}

/** True se for um código de boleto bancário de 44 dígitos com o dígito verificador correto. */
export function isBoletoBancario(code: string): boolean {
  if (!/^\d{44}$/.test(code) || code[0] === "8") return false;
  return mod11(code.slice(0, 4) + code.slice(5)) === Number(code[4]);
}

/** Linha digitável de 47 dígitos (somente números) a partir do código de barras de 44 dígitos. */
export function linhaDigitavel(code: string): string | null {
  if (!isBoletoBancario(code)) return null;
  const livre = code.slice(19);
  const c1 = code.slice(0, 4) + livre.slice(0, 5);
  const c2 = livre.slice(5, 15);
  const c3 = livre.slice(15, 25);
  return c1 + mod10(c1) + c2 + mod10(c2) + c3 + mod10(c3) + code[4] + code.slice(5, 19);
}

/** "03399.01886 58700.003922 30880.001018 1 16530000130801" */
export function formatLinhaDigitavel(linha: string): string {
  return `${linha.slice(0, 5)}.${linha.slice(5, 10)} ${linha.slice(10, 15)}.${linha.slice(15, 21)} ${linha.slice(21, 26)}.${linha.slice(26, 32)} ${linha[32]} ${linha.slice(33)}`;
}

/** Valor do boleto em reais (0 quando o código não traz valor). */
export function valorBoleto(code: string): number {
  return Number(code.slice(9, 19)) / 100;
}

/** Boleto de arrecadação/convênio (contas de consumo, tributos): 44 dígitos começando com 8. */
export function isBoletoConvenio(code: string): boolean {
  if (!/^8\d{43}$/.test(code)) return false;
  const id = code[2];
  if (id !== "6" && id !== "7" && id !== "8" && id !== "9") return false;
  const rest = code.slice(0, 3) + code.slice(4);
  const dv = id === "6" || id === "7" ? mod10(rest) : mod11Convenio(rest);
  return dv === Number(code[3]);
}

/**
 * O leitor de ITF só devolve códigos que possam ser conferidos pelo dígito verificador.
 * Sem checksum, qualquer texto ou tabela impressa poderia gerar um número falso.
 */
export function isAcceptedItf(code: string): boolean {
  return isBoletoBancario(code) || isBoletoConvenio(code);
}

/** 44 dígitos começando com 8, mas sem conferir o DV (usado só com confirmação extra). */
export function isConvenioShape(code: string): boolean {
  return /^8\d{43}$/.test(code);
}
