"use client";

import Link from "next/link";
import { useState } from "react";
import { hojeBR } from "@/lib/frequencia/datas";
import { rotuloTurma, type TurmaAdmin } from "@/lib/frequencia/tipos";
import Icone from "../icones";
import { Card, Titulo, campo } from "../ui";

const botao =
  "btn-hover inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-bold focus-visible:ring-4 focus-visible:ring-genoma-500/25 focus-visible:outline-none";

export default function Relatorios({ turmas, dataInicial }: { turmas: TurmaAdmin[]; dataInicial?: string }) {
  const hoje = hojeBR();
  const ativas = turmas.filter((t) => t.ativa);
  const [dia, setDia] = useState(dataInicial || hoje);
  const [turma, setTurma] = useState("todas");
  const [semana, setSemana] = useState(dataInicial || hoje);

  return (
    <div className="space-y-5">
      <div className="max-w-2xl">
        <Titulo icone="relatorio">Relatórios</Titulo>
        <p className="mt-2 text-sm text-neutral-600">Escolha o relatório, abra na tela e use “Imprimir / Salvar PDF”.</p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="flex flex-col p-5">
          <span className="mb-3 inline-flex size-11 items-center justify-center rounded-xl bg-genoma-50 text-genoma-600">
            <Icone nome="calendario" className="size-6" />
          </span>
          <h3 className="text-lg font-semibold text-neutral-900">Relatório do dia</h3>
          <p className="mt-1 flex-1 text-sm text-neutral-600">Todas as turmas em uma folha: quem lançou, quantos presentes e a lista de faltas e justificadas.</p>
          <label className="mt-4 block text-sm font-semibold text-neutral-800" htmlFor="rel-dia">
            Dia
          </label>
          <input id="rel-dia" type="date" className={`${campo} campo-data mt-1.5`} value={dia} max={hoje} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => e.target.value && setDia(e.target.value)} />
          <Link href={`/frequencia/relatorio-dia?data=${dia}`} className={`${botao} mt-4 bg-genoma-500 text-white hover:bg-genoma-600`}>
            <Icone nome="relatorio" /> Abrir relatório do dia
          </Link>
        </Card>

        <Card className="flex flex-col p-5">
          <span className="mb-3 inline-flex size-11 items-center justify-center rounded-xl bg-laranja-50 text-laranja-600">
            <Icone nome="grafico" className="size-6" />
          </span>
          <h3 className="text-lg font-semibold text-neutral-900">Relatório semanal</h3>
          <p className="mt-1 flex-1 text-sm text-neutral-600">Segunda a sexta, aluno por aluno, com faltas e percentual. De uma turma ou de todas de uma vez.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-neutral-800" htmlFor="rel-turma">
                Turma
              </label>
              <select id="rel-turma" className={`${campo} mt-1.5`} value={turma} onChange={(e) => setTurma(e.target.value)}>
                <option value="todas">Todas as turmas</option>
                {ativas.map((t) => (
                  <option key={t.id} value={t.id}>
                    {rotuloTurma(t)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-neutral-800" htmlFor="rel-sem">
                Qualquer dia da semana
              </label>
              <input id="rel-sem" type="date" className={`${campo} campo-data mt-1.5`} value={semana} max={hoje} onClick={(e) => e.currentTarget.showPicker?.()} onChange={(e) => e.target.value && setSemana(e.target.value)} />
            </div>
          </div>
          <Link href={`/frequencia/relatorio?turma=${turma}&data=${semana}`} className={`${botao} mt-4 bg-laranja-500 text-white hover:bg-laranja-600`}>
            <Icone nome="relatorio" /> Abrir relatório semanal
          </Link>
        </Card>
      </div>
    </div>
  );
}
