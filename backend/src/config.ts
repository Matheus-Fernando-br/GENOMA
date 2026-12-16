import { randomBytes } from "node:crypto";

export interface Config {
  port: number;
  /** Conexão do Postgres (Supabase). Sem ela, só em desenvolvimento, usa um banco em memória. */
  databaseUrl?: string;
  jwtSecret: string;
  /** Usuário e senha iniciais da coordenação (criados apenas se ainda não existirem). */
  coordUser: string;
  coordPassword?: string;
  /** Origens permitidas no CORS. Vazio = qualquer origem (a API usa token no cabeçalho, não cookies). */
  corsOrigins: string[];
  isProd: boolean;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const isProd = env.NODE_ENV === "production";
  let jwtSecret = env.JWT_SECRET ?? "";
  if (isProd && jwtSecret.length < 32) {
    throw new Error("JWT_SECRET precisa ter pelo menos 32 caracteres em produção.");
  }
  if (!jwtSecret) jwtSecret = randomBytes(32).toString("hex"); // desenvolvimento: muda a cada início

  return {
    port: Number(env.PORT ?? 4000),
    databaseUrl: env.DATABASE_URL || undefined,
    jwtSecret,
    coordUser: env.COORD_USER || "coordenacao",
    coordPassword: env.COORD_PASSWORD || undefined,
    corsOrigins: (env.CORS_ORIGINS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    isProd,
  };
}
