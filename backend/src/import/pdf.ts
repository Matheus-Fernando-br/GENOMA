/*
 * Extrai as linhas de texto de um PDF, na ordem de leitura.
 *
 * Detalhe importante dos relatórios da escola: quando o nome do aluno é muito longo ele quebra em duas
 * linhas, e o número + matrícula ficam entre elas (uma linha do nome ~4 pt acima, outra ~7 pt abaixo).
 * Por isso, depois de agrupar o texto por altura, cada pedaço de nome solto é ligado à linha de
 * "número + matrícula" mais próxima na vertical.
 */

interface Linha {
  y: number;
  x: number;
  texto: string;
}

/** Linha de aluno: "27 90000027 ..." (número da lista + matrícula, com ou sem o nome na mesma linha). */
const ANCORA = /^(\d{1,3})\s+(\d{5,10})(?:\s+(.*))?$/;
/** Pedaço de nome solto: só letras, sem números nem dois-pontos. */
const PEDACO_DE_NOME = /^[\p{L}][\p{L}'’.\- ]*$/u;
/** Textos de cabeçalho/rodapé que nunca são parte de um nome. */
const NAO_E_NOME = /^(assinaturas?|professor|per[ií]odo|nome|matr[ií]cula)$/i;
/** Distância vertical máxima (em pontos) entre um pedaço de nome e a sua matrícula. */
const ALCANCE = 9;

export function juntarNomesQuebrados(linhas: Linha[]): string[] {
  const ancoras = linhas.map((l, i) => ({ l, i })).filter(({ l }) => ANCORA.test(l.texto));
  const atribuido = new Map<number, Linha[]>(); // índice da âncora → pedaços de nome
  const consumidas = new Set<number>();

  linhas.forEach((l, i) => {
    if (ANCORA.test(l.texto) || !PEDACO_DE_NOME.test(l.texto.trim()) || NAO_E_NOME.test(l.texto.trim())) return;
    let melhor: { i: number; d: number } | null = null;
    for (const a of ancoras) {
      const d = Math.abs(a.l.y - l.y);
      if (d <= ALCANCE && (!melhor || d < melhor.d)) melhor = { i: a.i, d };
    }
    if (!melhor) return;
    atribuido.set(melhor.i, [...(atribuido.get(melhor.i) ?? []), l]);
    consumidas.add(i);
  });

  const saida: string[] = [];
  linhas.forEach((l, i) => {
    if (consumidas.has(i)) return;
    const extras = atribuido.get(i);
    if (!extras) {
      saida.push(l.texto);
      return;
    }
    const m = ANCORA.exec(l.texto)!;
    const proprio: Linha[] = m[3] ? [{ y: l.y, x: l.x, texto: m[3] }] : [];
    const nome = [...extras, ...proprio]
      .sort((a, b) => b.y - a.y) // de cima para baixo
      .map((p) => p.texto.trim())
      .join(" ");
    saida.push(`${m[1]} ${m[2]} ${nome}`);
  });
  return saida;
}

/** Lê o PDF e devolve as linhas de texto (de cima para baixo, da esquerda para a direita). */
export async function linhasDoPdf(dados: Uint8Array): Promise<string[]> {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const tarefa = getDocument({ data: dados, useSystemFonts: true, disableFontFace: true });
  const doc = await tarefa.promise;
  const todas: string[] = [];

  try {
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      const itens = (content.items as Array<{ str: string; transform: number[] }>)
        .filter((i) => i.str.trim() !== "")
        .map((i) => ({ x: i.transform[4], y: i.transform[5], s: i.str }));

      // junta pedaços na mesma altura (tolerância de 3 pontos) = uma linha
      itens.sort((a, b) => b.y - a.y || a.x - b.x);
      const linhas: Linha[] = [];
      let atual: typeof itens = [];
      const fecha = () => {
        if (!atual.length) return;
        atual.sort((a, b) => a.x - b.x);
        linhas.push({ y: atual[0].y, x: atual[0].x, texto: atual.map((i) => i.s).join(" ") });
        atual = [];
      };
      for (const it of itens) {
        if (atual.length && Math.abs(atual[0].y - it.y) > 3) fecha();
        atual.push(it);
      }
      fecha();

      todas.push(...juntarNomesQuebrados(linhas));
      page.cleanup();
    }
  } finally {
    await tarefa.destroy();
  }
  return todas;
}
