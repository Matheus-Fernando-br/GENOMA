/** Remove acentos e padroniza para comparar nomes: "João  da Silva" → "JOAO DA SILVA". */
export function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[ºª°]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

/** Nome de acesso: minúsculas, sem acento, espaços viram ponto ("Maria Souza" → "maria.souza"). */
export function normUsuario(s: string): string {
  return s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ".")
    .replace(/[^a-z0-9._-]/g, "");
}

/** Sugere um usuário a partir do nome: "Maria da Silva Souza" → "maria.souza". */
export function sugerirUsuario(nome: string): string {
  const partes = nome
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/\s+/)
    .filter((p) => p && !["da", "de", "do", "das", "dos", "e"].includes(p));
  if (partes.length === 0) return "";
  return normUsuario(partes.length === 1 ? partes[0] : `${partes[0]}.${partes[partes.length - 1]}`);
}
