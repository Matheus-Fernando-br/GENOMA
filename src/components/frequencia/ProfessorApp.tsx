"use client";

import { useCallback, useEffect, useState } from "react";
import { ApiError, api } from "@/lib/frequencia/api";
import { ordenarTurmas, type Turma } from "@/lib/frequencia/tipos";
import { useSessao } from "@/lib/frequencia/useSessao";
import AreaShell from "./AreaShell";
import LancarChamada from "./LancarChamada";
import { Aviso, Spinner } from "./ui";

export default function ProfessorApp() {
  const { sessao, pronto, sair, expirou } = useSessao("professor");
  const [turmas, setTurmas] = useState<Turma[] | null>(null);
  const [erro, setErro] = useState("");

  const tratar = useCallback(
    (e: unknown) => {
      if (e instanceof ApiError && e.status === 401) return expirou();
      setErro(e instanceof Error ? e.message : "Algo deu errado.");
    },
    [expirou],
  );

  useEffect(() => {
    if (!pronto) return;
    api<Turma[]>("/turmas").then((t) => setTurmas(ordenarTurmas(t))).catch(tratar);
  }, [pronto, tratar]);

  return (
    <AreaShell sessao={sessao} sair={sair} titulo="Lançar frequência" subtitulo="Escolha a turma e o dia, marque as faltas e salve. Quem não for marcado fica presente.">
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {!turmas ? (
        !erro && <Spinner texto="Carregando suas turmas…" />
      ) : turmas.length === 0 ? (
        <Aviso tipo="alerta">Nenhuma turma foi liberada para você ainda. Fale com a coordenação.</Aviso>
      ) : (
        <div className="anim-sobe">
          <LancarChamada turmas={turmas} tratar={tratar} />
        </div>
      )}
    </AreaShell>
  );
}
