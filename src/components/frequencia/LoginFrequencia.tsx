"use client";

import { irParaCampo } from "@/lib/frequencia/foco";
import Icone from "./icones";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { API_URL, api, areaDe, lerSessao, salvarSessao, type Sessao } from "@/lib/frequencia/api";
import { Aviso, Botao, campo } from "./ui";

type Servidor = "acordando" | "pronto" | "fora";

export default function LoginFrequencia() {
  const router = useRouter();
  const params = useSearchParams();
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const [erro, setErro] = useState(params.get("expirou") ? "Sua sessão terminou. Entre novamente." : "");
  const [enviando, setEnviando] = useState(false);
  const [servidor, setServidor] = useState<Servidor>("acordando");

  // Já logado: vai direto para a área. Também "acorda" o servidor (o plano gratuito do Render dorme quando parado).
  useEffect(() => {
    const s = lerSessao();
    if (s) {
      router.replace(areaDe(s.usuario.tipo));
      return;
    }
    let vivo = true;
    fetch(`${API_URL}/health`)
      .then((r) => vivo && setServidor(r.ok ? "pronto" : "fora"))
      .catch(() => vivo && setServidor("fora"));
    return () => {
      vivo = false;
    };
  }, [router]);

  async function entrar(e: FormEvent) {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    if (!usuario.trim() || !senha) {
      setErro(!usuario.trim() ? "Informe o usuário." : "Informe a senha.");
      irParaCampo(form.querySelector<HTMLInputElement>(!usuario.trim() ? 'input[autocomplete="username"]' : 'input[autocomplete="current-password"]'));
      return;
    }
    setErro("");
    setEnviando(true);
    try {
      const r = await api<Sessao>("/auth/login", { method: "POST", body: { usuario, senha }, anonimo: true });
      salvarSessao(r);
      router.replace(areaDe(r.usuario.tipo));
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível entrar.");
      setEnviando(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="anim-sobe rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8">
        <p className="text-xs font-semibold tracking-[0.18em] text-laranja-600 uppercase">Colégio Genoma Timóteo</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-genoma-900">Frequência dos alunos</h1>
        <p className="mt-2 text-sm text-neutral-600">Entre para lançar a frequência ou acompanhar a coordenação.</p>

        <form onSubmit={entrar} className="mt-6 space-y-4" noValidate>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-neutral-800">Usuário</span>
            <div className="relative">
            <Icone nome="usuario" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400" />
            <input
              className={`${campo} pl-10`}
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              autoFocus
              placeholder="Seu usuário"
            />
            </div>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-neutral-800">Senha</span>
            <div className="relative">
              <Icone nome="cadeado" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400" />
              <input
                className={`${campo} pr-12 pl-10`}
                type={mostrar ? "text" : "password"}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                autoComplete="current-password"
                placeholder="Sua senha"
              />
              <button
                type="button"
                onClick={() => setMostrar((m) => !m)}
                aria-label={mostrar ? "Ocultar senha" : "Mostrar senha"}
                className="absolute inset-y-0 right-1.5 my-auto flex size-10 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100"
              >
                <Icone nome={mostrar ? "olhoFechado" : "olho"} className="size-5" />
              </button>
            </div>
            <span className="mt-1.5 block text-xs text-neutral-500">
              A senha dos professores é formada <strong>apenas por números</strong>.
            </span>
          </label>

          {erro && <Aviso tipo="erro">{erro}</Aviso>}

          <Botao type="submit" className="w-full py-3" disabled={enviando}>
            <Icone nome="sair" className="size-4 rotate-180" /> {enviando ? "Entrando…" : "Entrar"}
          </Botao>
        </form>

        <p className="mt-5 flex items-center gap-2 text-xs text-neutral-500" aria-live="polite">
          <span
            className={`size-2 rounded-full ${servidor === "pronto" ? "bg-genoma-500" : servidor === "fora" ? "bg-red-500" : "animate-pulse bg-laranja-500"}`}
            aria-hidden
          />
          {servidor === "pronto" && "Sistema pronto."}
          {servidor === "acordando" && "Acordando o sistema… na primeira vez do dia pode levar cerca de 1 minuto."}
          {servidor === "fora" && "Não consegui falar com o sistema agora. Você ainda pode tentar entrar."}
        </p>
      </div>
    </div>
  );
}
