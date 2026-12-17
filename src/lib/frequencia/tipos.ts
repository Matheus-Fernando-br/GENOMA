export type Status = "P" | "F" | "J";
export type Celula = Status | "*" | null;

export interface Turma {
  id: string;
  nome: string;
  serie?: string | null;
  turno?: string | null;
  total_alunos?: number;
}

/** "701 · 7º Ano · Matutino" */
export function rotuloTurma(t: { nome: string; serie?: string | null; turno?: string | null }): string {
  const turno = t.turno ? t.turno.charAt(0) + t.turno.slice(1).toLowerCase() : "";
  // mostra a série (ex.: "6º Ano · Matutino"); o código interno (601, 41…) só aparece se a turma não tiver série
  return [t.serie || t.nome, turno].filter(Boolean).join(" · ");
}

export interface FichaChamada {
  turma: Turma;
  data: string;
  sem_aula: { motivo: string } | null;
  lancada: boolean;
  atualizada_em: string | null;
  alunos: Array<{ id: string; nome: string; ativo: boolean; status: Status | null; observacao: string | null }>;
  outras_chamadas: Array<{ professor: string; atualizada_em: string }>;
  /** Preenchido só quando a coordenação consulta/lança em nome de um professor. */
  professor: { id: string; nome: string } | null;
  lancada_por_coordenacao: { nome: string; motivo: string | null } | null;
}

export interface RelatorioDia {
  data: string;
  util: boolean;
  motivo: string | null;
  turmas: Array<{
    id: string;
    nome: string;
    serie: string | null;
    turno: string | null;
    total_alunos: number;
    lancada: boolean;
    professores: string[];
    por_coordenacao: string[];
    presentes: number;
    faltas: Array<{ nome: string }>;
    justificadas: Array<{ nome: string; observacao: string | null }>;
    divergentes: Array<{ nome: string }>;
  }>;
}

export interface RelatorioSemanal {
  turma: Turma;
  inicio: string;
  fim: string;
  dias: Array<{ data: string; sem_aula: string | null; lancada: boolean; professores: string[] }>;
  alunos: Array<{
    id: string;
    nome: string;
    ativo: boolean;
    celulas: Record<string, Celula>;
    presencas: number;
    faltas: number;
    justificadas: number;
    parciais: number;
    percentual: number | null;
  }>;
  resumo: { total_alunos: number; dias_lancados: number; faltas: number; justificadas: number };
}

export interface Painel {
  data: string;
  util: boolean;
  motivo: string | null;
  kpis: {
    esperadas: number;
    lancadas: number;
    pendentes: number;
    presentes: number;
    faltas: number;
    justificadas: number;
    parciais: number;
    percentual_presenca: number | null;
    alunos: number;
    professores: number;
    turmas: number;
  };
  professores: Array<{
    id: string;
    nome: string;
    status: "ok" | "parcial" | "pendente" | "sem_aula" | "sem_turma";
    lancadas: number;
    esperadas: number;
    turmas: Array<{ id: string; nome: string; lancada: boolean; atualizada_em: string | null; presentes: number; faltas: number; justificadas: number; por_coordenacao: boolean; motivo: string | null }>;
  }>;
  turmas: Array<{
    id: string;
    nome: string;
    serie?: string | null;
    turno?: string | null;
    total_alunos: number;
    lancada: boolean;
    presentes: number;
    faltas: number;
    justificadas: number;
    lancada_por: string[];
  }>;
  tendencia: Array<{ data: string; util: boolean; lancadas: number; esperadas: number; percentual_presenca: number | null }>;
  alunos_atencao: Array<{ id: string; nome: string; turma: string | null; faltas: number; justificadas: number }>;
}

export interface Professor {
  id: string;
  nome: string;
  usuario: string;
  ativo: boolean;
  ultimo_login: string | null;
  email: string | null;
  disciplina: string | null;
  turmas: Array<{ id: string; nome: string }>;
}

export interface TurmaAdmin {
  id: string;
  nome: string;
  serie: string | null;
  turno: string | null;
  ativa: boolean;
  ano_letivo: number;
  alunos: number;
  professores: Array<{ id: string; nome: string }>;
}

export interface AlunoAdmin {
  id: string;
  nome: string;
  matricula: string | null;
  ativo: boolean;
  entrada_em: string;
  saida_em: string | null;
  turma_id: string | null;
  turma: string | null;
}

export type Escopo = "turmas_do_pdf" | "escola_toda";

export interface PreviaImportacao {
  id: string;
  arquivo: string;
  status: string;
  estrategia: string;
  anoLetivo: number;
  turmas: Array<{ nome: string; serie?: string; turno?: string; curso?: string; total: number; saidas: number }>;
  ignoradas: string[];
  resumo: {
    escopo: Escopo;
    totalNoPdf: number;
    turmasNovas: string[];
    novos: number;
    mantidos: number;
    movidos: number;
    reativados: number;
    inativados: number;
    saidos: number;
    ignoradosSaidos: number;
    matriculasAtualizadas: number;
  };
  detalhes: {
    novos: Array<{ nome: string; turma: string }>;
    movidos: Array<{ nome: string; turma: string; de?: string | null }>;
    reativados: Array<{ nome: string; turma: string; de?: string | null }>;
    inativados: Array<{ nome: string; turma: string }>;
    saidos: Array<{ nome: string; turma: string; situacao: string; saida?: string }>;
  };
}

export interface HistoricoImportacao {
  id: string;
  arquivo: string;
  status: "pendente" | "aplicada" | "cancelada";
  criado_em: string;
  aplicada_em: string | null;
  por: string | null;
  resumo: PreviaImportacao["resumo"] | null;
}

/**
 * Ordem escolar das turmas: 1º ao 5º ano (vespertino), 6º ao 9º ano e 1ª a 3ª série (matutino).
 * Usa a série quando existe e, sem ela, o número da turma (11…51, 601…901, 101…301).
 */
export function ordemTurma(t: { nome: string; serie?: string | null }): number {
  const m = /(\d+)\s*[º°ªa]?\s*(ano|s[eé]rie)/i.exec(t.serie ?? "");
  if (m) return Number(m[1]) + (/s[eé]rie/i.test(m[2]) ? 9 : 0);
  const n = (t.nome ?? "").replace(/\D/g, "");
  if (/^[1-5]1$/.test(n)) return Number(n[0]);
  if (/^[6-9]01$/.test(n)) return Number(n[0]);
  if (/^[1-3]01$/.test(n)) return 9 + Number(n[0]);
  return 100 + (Number(n) || 0);
}

export function ordenarTurmas<T extends { nome: string; serie?: string | null }>(l: T[]): T[] {
  return [...l].sort((a, b) => ordemTurma(a) - ordemTurma(b) || a.nome.localeCompare(b.nome, "pt-BR", { numeric: true }));
}

export interface RegistroDia {
  professor: string;
  disciplina: string | null;
  turma: string;
  status: string;
  observacao: string | null;
  hora: string;
  por_coordenacao?: string | null;
}

export interface ResolucaoDia {
  status: string;
  motivo: string;
  por: string | null;
}

export interface Divergencia {
  aluno_id: string;
  aluno: string;
  turma: string | null;
  data: string;
  registros: RegistroDia[];
  resolucao: ResolucaoDia | null;
}

export interface FichaAluno {
  aluno: {
    id: string;
    nome: string;
    matricula: string | null;
    ativo: boolean;
    entrada_em: string;
    saida_em: string | null;
    turma: { id: string; nome: string; serie: string | null; turno: string | null; curso: string | null; ano_letivo: number | null } | null;
  };
  de: string;
  ate: string;
  resumo: { dias_letivos: number; presentes: number; faltas: number; justificadas: number; parciais: number; sem_registro: number; percentual: number | null };
  dias: Array<{
    data: string;
    util: boolean;
    sem_aula: string | null;
    status: Celula;
    turma: string | null;
    professores: string[];
    observacoes: string[];
    por_coordenacao: boolean;
    registros: RegistroDia[];
    resolucao: ResolucaoDia | null;
  }>;
}
