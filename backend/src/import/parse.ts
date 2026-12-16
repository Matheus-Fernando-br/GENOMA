import { norm } from "../text.ts";

/*
 * Lê a lista de alunos de um PDF (já convertido em linhas de texto) e separa turmas e alunos.
 *
 * Ainda não conhecemos o formato final do PDF da escola, então há duas estratégias e usamos a que
 * encontrar mais alunos:
 *   A) por seções:  uma linha de cabeçalho de turma ("Turma: 701", "7º ANO A") seguida dos alunos;
 *   B) por linha:   cada linha traz o aluno e a turma ("12345  JOÃO DA SILVA  701").
 * O resultado sempre passa por uma tela de conferência antes de ser aplicado.
 */

export interface ParsedAluno {
  nome: string;
  matricula?: string;
  /** "CANCELOU", "TRANSFERIDO"…: o aluno saiu da escola e não deve aparecer nas chamadas */
  situacao?: string;
  /** data da saída (AAAA-MM-DD), quando o PDF informa */
  saida?: string;
}
export interface ParsedTurma {
  nome: string;
  curso?: string;
  serie?: string;
  turno?: string;
  alunos: ParsedAluno[];
}
export interface ParseResult {
  turmas: ParsedTurma[];
  /** linhas que não foram reconhecidas como turma nem aluno (para o coordenador conferir) */
  ignoradas: string[];
  estrategia: "relatorio" | "secoes" | "linha" | "nenhuma";
  anoLetivo?: number;
}

const LETRA = "\\p{L}";
/** Nome de pessoa: 2 a 10 palavras só com letras, apóstrofo, ponto e hífen. */
const NOME = new RegExp(`^${LETRA}[${LETRA}'’.\\-]*(?:\\s+${LETRA}[${LETRA}'’.\\-]*){1,9}$`, "u");

/** Palavras de cabeçalho/rodapé que nunca são nomes de alunos. */
const RUIDO =
  /(p[áa]gina|^total\b|relat[óo]rio|col[ée]gio|genoma|emitid|impress|ano letivo|trimestre|bimestre|semestre|lista d|listagem|di[áa]rio|chamada|situa[çc][ãa]o|respons[áa]vel|^nome$|^aluno|^matr[ií]cula|^turno|^professor|^sexo|^nasc|^n[ºo°]\b|^data\b|^hora\b)/i;

const TURNO = "(?:matutino|vespertino|manh[ãa]|tarde|integral|noite|noturno)";

/** Cabeçalho de turma. Devolve o nome da turma ou null. */
export function cabecalhoTurma(linha: string): string | null {
  const l = linha.trim();
  const rotulo = /^(?:turma|classe|s[ée]rie)\s*[:\-–]?\s*(.+)$/i.exec(l);
  if (rotulo) return limparTurma(rotulo[1]);

  // "7º ANO A", "7 ANO B - MANHÃ", "1ª SÉRIE C"
  if (new RegExp(`^\\d{1,2}\\s*[ºo°ª]?\\s*(?:ano|s[ée]rie)\\s*[A-Za-z]?(?:\\s*[-–]\\s*${TURNO})?$`, "i").test(l)) {
    return limparTurma(l);
  }
  // "701", "801" (turma com 3 dígitos, sozinha na linha)
  if (/^\d{3}$/.test(l)) return l;
  // "8º A", "6 B"
  if (/^\d{1,2}\s*[ºo°ª]?\s*[A-Za-z]$/.test(l)) return limparTurma(l);
  return null;
}

function limparTurma(s: string): string {
  return s
    .replace(new RegExp(`\\s*[-–]\\s*${TURNO}\\s*$`, "i"), "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);
}

/** Separa "123 NOME" / "01 - NOME" em prefixo numérico e nome. */
function separarPrefixo(linha: string): { numero?: string; texto: string } {
  const m = /^(\d{1,8})\s*[.\-–)]?\s+(.+)$/.exec(linha.trim());
  return m ? { numero: m[1], texto: m[2].trim() } : { texto: linha.trim() };
}

function pareceNome(texto: string): boolean {
  return texto.length >= 5 && texto.length <= 90 && NOME.test(texto) && !RUIDO.test(texto);
}

function alunoDe(linha: string): ParsedAluno | null {
  const { numero, texto } = separarPrefixo(linha);
  if (!pareceNome(texto)) return null;
  // Número curto (1–3 dígitos) é a ordem na lista; longo é a matrícula.
  return numero && numero.length >= 4 ? { nome: texto, matricula: numero } : { nome: texto };
}

/** Agrupa preservando a ordem e sem repetir o mesmo aluno na turma. */
class Agrupador {
  private mapa = new Map<string, ParsedTurma>();
  private vistos = new Set<string>();
  add(turma: string, aluno: ParsedAluno): void {
    const chave = norm(turma);
    let t = this.mapa.get(chave);
    if (!t) this.mapa.set(chave, (t = { nome: turma, alunos: [] }));
    const id = `${chave}|${aluno.matricula ?? norm(aluno.nome)}`;
    if (this.vistos.has(id)) return;
    this.vistos.add(id);
    t.alunos.push(aluno);
  }
  resultado(): ParsedTurma[] {
    return [...this.mapa.values()].filter((t) => t.alunos.length > 0);
  }
}

function porSecoes(linhas: string[]): { turmas: ParsedTurma[]; ignoradas: string[] } {
  const g = new Agrupador();
  const ignoradas: string[] = [];
  let atual: string | null = null;
  for (const linha of linhas) {
    const turma = cabecalhoTurma(linha);
    if (turma) {
      atual = turma;
      continue;
    }
    const aluno = alunoDe(linha);
    if (aluno && atual) g.add(atual, aluno);
    else ignoradas.push(linha);
  }
  return { turmas: g.resultado(), ignoradas };
}

/** Turma no fim da linha: "JOÃO DA SILVA 701", "MARIA SOUZA 7º ANO A". */
const TURMA_NO_FIM = /^(.*\S)\s+(\d{3}|\d{1,2}\s*[ºo°ª]?\s*(?:ano|s[ée]rie)\s*[A-Za-z]?|\d{1,2}\s*[ºo°ª]\s*[A-Za-z])$/i;

function porLinha(linhas: string[]): { turmas: ParsedTurma[]; ignoradas: string[] } {
  const g = new Agrupador();
  const ignoradas: string[] = [];
  for (const linha of linhas) {
    const m = TURMA_NO_FIM.exec(linha.trim());
    const aluno = m ? alunoDe(m[1]) : null;
    if (m && aluno) g.add(limparTurma(m[2]), aluno);
    else ignoradas.push(linha);
  }
  return { turmas: g.resultado(), ignoradas };
}

/* ---------------------------------------------------------------------------------------------
 * Estratégia "relatorio": o formato do relatório "Alunos por Turma" do sistema da escola:
 *   Curso: EF Anos Finais   Série: 6º Ano   Turma: 601   Turno: MATUTINO   Ano Letivo: 2026
 *   1  90000001  ANA FICTICIA DA SILVA
 *   3  90000003  CARLA TESTE LIMA   CANCELOU - 31/01/2027
 * ------------------------------------------------------------------------------------------ */

const SITUACOES =
  "CANCELOU|CANCELADO|CANCELADA|TRANSFERIDO|TRANSFERIDA|REMANEJADO|REMANEJADA|DESISTENTE|DESLIGADO|DESLIGADA|EVADIDO|EVADIDA|TRANCADO|TRANCADA|FALECIDO|FALECIDA";
const COM_SITUACAO = new RegExp(`^(.*?)\\s+(${SITUACOES})\\s*-\\s*(\\d{2})/(\\d{2})/(\\d{4})\\s*$`, "i");
const LINHA_ALUNO = /^(\d{1,3})\s+(\d{5,10})\s+(.+)$/;

export function cabecalhoRelatorio(linha: string): { nome: string; curso?: string; serie?: string; turno?: string } | null {
  const t = /\bTurma:\s*(\S+)/i.exec(linha);
  if (!t) return null;
  const curso = /Curso:\s*(.+?)(?=\s+S[ée]rie:|\s+Turma:|$)/i.exec(linha)?.[1]?.trim();
  const serie = /S[ée]rie:\s*(.+?)(?=\s+Turma:|$)/i.exec(linha)?.[1]?.trim();
  const turno = /Turno:\s*(\p{L}+)/iu.exec(linha)?.[1]?.trim();
  return { nome: t[1].trim(), curso, serie, turno };
}

function porRelatorio(linhas: string[]): { turmas: ParsedTurma[]; ignoradas: string[]; anoLetivo?: number } {
  const mapa = new Map<string, ParsedTurma>();
  const vistos = new Set<string>();
  const ignoradas: string[] = [];
  let atual: ParsedTurma | null = null;
  let anoLetivo: number | undefined;

  for (const linha of linhas) {
    const ano = /Ano Letivo:\s*(\d{4})/i.exec(linha);
    if (ano) anoLetivo = Number(ano[1]);

    const cab = cabecalhoRelatorio(linha);
    if (cab) {
      const chave = norm(cab.nome);
      let t = mapa.get(chave);
      if (!t) mapa.set(chave, (t = { nome: cab.nome, alunos: [] }));
      t.curso ??= cab.curso;
      t.serie ??= cab.serie;
      t.turno ??= cab.turno;
      atual = t;
      continue;
    }

    const m = LINHA_ALUNO.exec(linha);
    if (!m || !atual) {
      if (!ano) ignoradas.push(linha);
      continue;
    }
    const matricula = m[2];
    let nome = m[3].replace(/\s+/g, " ").trim();
    let situacao: string | undefined;
    let saida: string | undefined;
    const s = COM_SITUACAO.exec(nome);
    if (s) {
      nome = s[1].trim();
      situacao = s[2].toUpperCase();
      saida = `${s[5]}-${s[4]}-${s[3]}`;
    }
    if (!pareceNome(nome)) {
      ignoradas.push(linha);
      continue;
    }
    // a mesma matrícula pode repetir no cabeçalho de páginas seguintes da mesma turma
    if (vistos.has(matricula)) continue;
    vistos.add(matricula);
    atual.alunos.push({ nome, matricula, ...(situacao ? { situacao, saida } : {}) });
  }
  return { turmas: [...mapa.values()].filter((t) => t.alunos.length > 0), ignoradas, anoLetivo };
}

export function interpretarLinhas(entrada: string[]): ParseResult {
  const linhas = entrada.map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const total = (r: { turmas: ParsedTurma[] }) => r.turmas.reduce((s, t) => s + t.alunos.length, 0);

  // 1º: o formato do relatório da escola (turma + matrícula + nome)
  const r = porRelatorio(linhas);
  if (total(r) > 0) return { ...r, estrategia: "relatorio" };

  const a = porSecoes(linhas);
  const b = porLinha(linhas);

  if (total(a) === 0 && total(b) === 0) return { turmas: [], ignoradas: linhas, estrategia: "nenhuma" };
  return total(b) > total(a)
    ? { ...b, estrategia: "linha" }
    : { ...a, estrategia: "secoes" };
}
