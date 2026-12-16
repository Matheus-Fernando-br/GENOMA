"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api } from "@/lib/frequencia/api";
import { diaSemana, fmtData } from "@/lib/frequencia/datas";
import { Aviso, Botao, Card, Spinner, Titulo, Vazio, campo } from "../ui";

export default function DiasSemAula({ onErro }: { onErro: (e: unknown) => void }) {
  const [dias, setDias] = useState<Array<{ data: string; motivo: string }> | null>(null);
  const [data, setData] = useState("");
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    try {
      setDias(await api("/coord/dias-sem-aula"));
    } catch (e) {
      onErro(e);
    }
  }, [onErro]);
  useEffect(() => {
    carregar();
  }, [carregar]);

  async function adicionar(e: FormEvent) {
    e.preventDefault();
    setErro("");
    try {
      await api("/coord/dias-sem-aula", { method: "POST", body: { data, motivo } });
      setData("");
      setMotivo("");
      await carregar();
    } catch (e2) {
      setErro(e2 instanceof Error ? e2.message : "Não foi possível salvar.");
    }
  }

  return (
    <Card className="p-4 sm:p-5">
      <Titulo>Dias sem aula</Titulo>
      <p className="mt-1 text-sm text-neutral-600">Feriados e recessos. Nesses dias o painel não cobra frequência dos professores. Sábados e domingos já são tratados sozinhos.</p>

      <form onSubmit={adicionar} className="mt-4 grid gap-2 sm:grid-cols-[auto_1fr_auto]">
        <input type="date" className={campo} value={data} onChange={(e) => setData(e.target.value)} required aria-label="Data" />
        <input className={campo} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo (ex.: Recesso escolar)" required minLength={2} maxLength={80} aria-label="Motivo" />
        <Botao type="submit">Adicionar</Botao>
      </form>
      {erro && <div className="mt-3"><Aviso tipo="erro">{erro}</Aviso></div>}

      <div className="mt-4">
        {!dias ? (
          <Spinner />
        ) : dias.length === 0 ? (
          <Vazio>Nenhum dia cadastrado.</Vazio>
        ) : (
          <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-200 text-sm">
            {dias.map((d) => (
              <li key={d.data} className="flex items-center justify-between gap-3 px-3 py-2">
                <span>
                  <strong>{fmtData(d.data)}</strong> <span className="text-neutral-500">({diaSemana(d.data)})</span> — {d.motivo}
                </span>
                <button
                  type="button"
                  className="rounded-md px-2 py-1 text-xs font-bold text-red-700 hover:bg-red-50"
                  onClick={async () => {
                    await api(`/coord/dias-sem-aula/${d.data}`, { method: "DELETE" }).catch(onErro);
                    carregar();
                  }}
                >
                  Remover
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
