"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { areaDe, limparSessao, lerSessao, type Sessao, type Tipo } from "./api";

/**
 * Garante que existe um login do tipo certo. Sem login (ou com a sessão vencida) volta para a tela de entrada;
 * se o tipo for o outro, leva para a área correta.
 */
export function useSessao(tipo: Tipo) {
  const router = useRouter();
  const [sessao, setSessao] = useState<Sessao | null>(null);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    const s = lerSessao();
    if (!s) {
      router.replace("/frequencia");
      return;
    }
    if (s.usuario.tipo !== tipo) {
      router.replace(areaDe(s.usuario.tipo));
      return;
    }
    setSessao(s);
    setPronto(true);
  }, [router, tipo]);

  const sair = useCallback(() => {
    limparSessao();
    router.replace("/frequencia");
  }, [router]);

  /** Chame quando a API responder 401. */
  const expirou = useCallback(() => {
    limparSessao();
    router.replace("/frequencia?expirou=1");
  }, [router]);

  return { sessao, pronto, sair, expirou };
}
