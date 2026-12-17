"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import DocumentPreview from "@/components/workspace/DocumentPreview";
import PrintPortal from "@/components/workspace/PrintPortal";
import { ApiError, api, areaDe, lerSessao, limparSessao, type Sessao } from "@/lib/frequencia/api";
import { addDias, diaSemanaCurto, fmtData, fmtDataHora, fmtDiaMes, hojeBR } from "@/lib/frequencia/datas";
import { ordenarTurmas, rotuloTurma, type Celula, type RelatorioSemanal as Dados } from "@/lib/frequencia/tipos";
import Icone from "./icones";
import AreaShell from "./AreaShell";
import { Aviso, Botao, Card, Spinner } from "./ui";

const COR: Record<string, string> = { P: "text-genoma-700", F: "font-bold text-red-600", J: "font-bold text-laranja-600", "*": "font-bold text-neutral-700" };
const rotuloCelula = (c: Celula) => c ?? "—";

/** O documento do relatório: aparece na tela e, igual, na impressão. */
function Documento({ d, por, geradoEm }: { d: Dados; por: string; geradoEm: Date }) {
  const lancadores = d.dias.filter((x) => x.professores.length > 0);
  return (
    <div className="doc-root report-flow mx-auto w-full max-w-[794px] bg-white p-6 text-[12px] leading-snug text-neutral-900 print:p-0">
      <style>{"@media print { @page { size: A4; margin: 12mm; } }"}</style>

      <div className="flex items-start justify-between gap-4 border-b-2 border-laranja-500 pb-3">
        <Image src="/brand/logo-header.png" alt="Genoma Sistema de Ensino" width={557} height={120} className="h-10 w-auto" />
        <div className="text-right">
          <h2 className="text-base font-bold text-genoma-700">RELATÓRIO SEMANAL DE FREQUÊNCIA</h2>
          <p className="text-[11px] text-neutral-500">Colégio Genoma Timóteo</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap justify-between gap-x-6 gap-y-1 text-[12px]">
        <p>
          <span className="text-neutral-500">Turma: </span>
          <strong>{rotuloTurma(d.turma)}</strong>
        </p>
        <p>
          <span className="text-neutral-500">Semana: </span>
          <strong>
            {fmtData(d.inicio)} a {fmtData(d.fim)}
          </strong>
        </p>
        <p>
          <span className="text-neutral-500">Alunos: </span>
          <strong>{d.resumo.total_alunos}</strong>
        </p>
      </div>

      <table className="mt-3 w-full border-collapse text-[11px]">
        <thead>
          <tr className="bg-genoma-500 text-white">
            <th className="w-7 border border-genoma-600 px-1 py-1 text-center">Nº</th>
            <th className="border border-genoma-600 px-2 py-1 text-left">Aluno</th>
            {d.dias.map((x) => (
              <th key={x.data} className="w-[52px] border border-genoma-600 px-1 py-1 text-center font-semibold">
                {diaSemanaCurto(x.data)}
                <br />
                <span className="font-normal">{fmtDiaMes(x.data)}</span>
                {x.sem_aula && <span className="block text-[9px] font-normal">sem aula</span>}
              </th>
            ))}
            <th className="w-8 border border-genoma-600 px-1 py-1 text-center" title="Presenças">P</th>
            <th className="w-8 border border-genoma-600 px-1 py-1 text-center" title="Faltas">F</th>
            <th className="w-8 border border-genoma-600 px-1 py-1 text-center" title="Faltas justificadas">J</th>
            <th className="w-10 border border-genoma-600 px-1 py-1 text-center">%</th>
          </tr>
        </thead>
        <tbody>
          {d.alunos.map((a, i) => (
            <tr key={a.id} className={i % 2 ? "bg-neutral-50" : ""}>
              <td className="border border-neutral-300 px-1 py-[3px] text-center text-neutral-500">{i + 1}</td>
              <td className="border border-neutral-300 px-2 py-[3px] font-medium">
                {a.nome}
                {!a.ativo && <span className="ml-1 text-[9px] font-normal text-neutral-400">(saiu)</span>}
              </td>
              {d.dias.map((x) => {
                const c = a.celulas[x.data] ?? null;
                return (
                  <td key={x.data} className={`border border-neutral-300 px-1 py-[3px] text-center ${x.sem_aula ? "bg-neutral-100" : ""} ${c ? COR[c] : "text-neutral-300"}`}>
                    {x.sem_aula && !c ? "" : rotuloCelula(c)}
                  </td>
                );
              })}
              <td className="border border-neutral-300 px-1 py-[3px] text-center">{a.presencas}</td>
              <td className={`border border-neutral-300 px-1 py-[3px] text-center ${a.faltas ? "font-bold text-red-600" : ""}`}>{a.faltas}</td>
              <td className="border border-neutral-300 px-1 py-[3px] text-center">{a.justificadas}</td>
              <td className="border border-neutral-300 px-1 py-[3px] text-center font-semibold">{a.percentual === null ? "—" : `${a.percentual}%`}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-3 grid gap-1 text-[11px] text-neutral-700">
        <p>
          <strong>Resumo:</strong> {d.resumo.dias_lancados} dia(s) com frequência lançada · {d.resumo.faltas} falta(s) · {d.resumo.justificadas} justificada(s).
        </p>
        {lancadores.length > 0 && (
          <p>
            <strong>Quem lançou:</strong> {lancadores.map((x) => `${diaSemanaCurto(x.data)} ${fmtDiaMes(x.data)} — ${x.professores.join(", ")}`).join(" · ")}
          </p>
        )}
        <p className="text-neutral-500">
          P = presente · F = falta · J = falta justificada · * = professores lançaram status diferentes no dia · — = sem lançamento
        </p>
      </div>

      <p className="mt-4 border-t border-neutral-200 pt-2 text-[10px] text-neutral-400">
        Gerado em {fmtDataHora(geradoEm)} por {por} · Rede Genoma Sistema de Ensino · Documento interno de gestão
      </p>
    </div>
  );
}

export default function RelatorioSemanal() {
  const router = useRouter();
  const params = useSearchParams();
  const turmaId = params.get("turma") ?? "";
  const data = params.get("data") || hojeBR();

  const [sessao, setSessao] = useState<Sessao | null>(null);
  const [lista, setLista] = useState<Dados[] | null>(null);
  const [progresso, setProgresso] = useState("");
  const [erro, setErro] = useState("");
  const [geradoEm] = useState(() => new Date());

  useEffect(() => {
    const s = lerSessao();
    if (!s) router.replace("/frequencia");
    else setSessao(s);
  }, [router]);

  useEffect(() => {
    if (!sessao || !turmaId) return;
    let vivo = true;
    setLista(null);
    setErro("");
    (async () => {
      try {
        if (turmaId === "todas") {
          const turmas = ordenarTurmas(await api<Array<{ id: string; nome: string; serie?: string | null }>>("/turmas"));
          const todos: Dados[] = [];
          for (const [i, t] of turmas.entries()) {
            if (!vivo) return;
            setProgresso(`Montando ${i + 1} de ${turmas.length} (${t.nome})…`);
            todos.push(await api<Dados>(`/turmas/${t.id}/relatorio-semanal?data=${data}`));
          }
          if (vivo) setLista(todos);
        } else {
          const d = await api<Dados>(`/turmas/${turmaId}/relatorio-semanal?data=${data}`);
          if (vivo) setLista([d]);
        }
      } catch (e) {
        if (!vivo) return;
        if (e instanceof ApiError && e.status === 401) {
          limparSessao();
          router.replace("/frequencia?expirou=1");
        } else setErro(e instanceof Error ? e.message : "Não foi possível carregar o relatório.");
      }
    })();
    return () => {
      vivo = false;
    };
  }, [sessao, turmaId, data, router]);
  const dados = lista?.[0] ?? null;

  const irParaSemana = useCallback(
    (novaData: string) => router.replace(`/frequencia/relatorio?turma=${turmaId}&data=${novaData}`),
    [router, turmaId],
  );

  const imprimir = () => {
    const anterior = document.title;
    document.title = `Frequencia_${turmaId === "todas" ? "todas-as-turmas" : (dados?.turma.nome ?? "")}_${dados?.inicio ?? data}`;
    const restaurar = () => {
      document.title = anterior;
      window.removeEventListener("afterprint", restaurar);
    };
    window.addEventListener("afterprint", restaurar);
    window.print();
  };

  const voltar = useMemo(() => (sessao ? areaDe(sessao.usuario.tipo) + (sessao.usuario.tipo === "coordenacao" ? "#relatorios" : "") : "/frequencia"), [sessao]);
  const sair = () => {
    limparSessao();
    router.replace("/frequencia");
  };

  return (
    <AreaShell sessao={sessao} sair={sair} titulo={turmaId === "todas" ? "Relatório semanal · todas as turmas" : "Relatório semanal"} subtitulo="Frequência de segunda a sexta. Use “Imprimir / Salvar PDF” e escolha “Salvar como PDF”." largura="max-w-5xl">
      <div className="mb-5 grid grid-cols-2 gap-2 print:hidden sm:flex sm:flex-wrap sm:items-center [&>*]:justify-center [&>*]:px-3 sm:[&>*]:px-4">
        <Link href={voltar} className="btn-hover inline-flex items-center gap-2 rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-bold text-neutral-700 hover:bg-neutral-50">
          <Icone nome="esquerda" /> Voltar
        </Link>
        <Botao variante="secundario" onClick={() => irParaSemana(addDias(data, -7))} aria-label="Semana anterior">
          <Icone nome="esquerda" /> Semana anterior
        </Botao>
        <Botao variante="secundario" onClick={() => irParaSemana(addDias(data, 7))} disabled={dados ? addDias(dados.inicio, 7) > hojeBR() : false}>
          Próxima semana <Icone nome="direita" />
        </Botao>
        <Botao variante="laranja" onClick={imprimir} disabled={!lista} className="sm:ml-auto">
          <Icone nome="imprimir" /> Imprimir / Salvar PDF
        </Botao>
      </div>

      {!turmaId && <Aviso tipo="erro">Escolha uma turma na tela de frequência para gerar o relatório.</Aviso>}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {turmaId && !lista && !erro && <Spinner texto={progresso || "Montando o relatório…"} />}

      {lista && (
        <>
          <Card className="space-y-6 bg-neutral-100 p-3 sm:p-5">
<DocumentPreview>
            {lista.map((d) => (
              <Documento key={d.turma.id} d={d} por={sessao?.usuario.nome ?? ""} geradoEm={geradoEm} />
            ))}
          </DocumentPreview>
</Card>
          <PrintPortal>
            {lista.map((d, i) => (
              <div key={d.turma.id} style={i < lista.length - 1 ? { breakAfter: "page" } : undefined}>
                <Documento d={d} por={sessao?.usuario.nome ?? ""} geradoEm={geradoEm} />
              </div>
            ))}
          </PrintPortal>
        </>
      )}
    </AreaShell>
  );
}
