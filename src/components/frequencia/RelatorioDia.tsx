"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import DocumentPreview from "@/components/workspace/DocumentPreview";
import PrintPortal from "@/components/workspace/PrintPortal";
import { ApiError, api, lerSessao, limparSessao, type Sessao } from "@/lib/frequencia/api";
import { addDias, diaSemana, fmtData, fmtDataHora, hojeBR } from "@/lib/frequencia/datas";
import { ordenarTurmas, rotuloTurma, type RelatorioDia as Dados } from "@/lib/frequencia/tipos";
import Icone from "./icones";
import AreaShell from "./AreaShell";
import { Aviso, Botao, Card, Spinner } from "./ui";

function Documento({ d, por, geradoEm }: { d: Dados; por: string; geradoEm: Date }) {
  const lancadas = d.turmas.filter((t) => t.lancada).length;
  const tot = d.turmas.reduce((s, t) => ({ p: s.p + t.presentes, f: s.f + t.faltas.length, j: s.j + t.justificadas.length }), { p: 0, f: 0, j: 0 });
  const comOcorrencia = d.turmas.filter((t) => t.faltas.length || t.justificadas.length || t.divergentes.length);
  return (
    <div className="doc-root report-flow mx-auto w-full max-w-[794px] bg-white p-6 text-[12px] leading-snug text-neutral-900 print:p-0">
      <style>{"@media print { @page { size: A4; margin: 12mm; } }"}</style>
      <div className="flex items-start justify-between gap-4 border-b-2 border-laranja-500 pb-3">
        <Image src="/brand/logo-header.png" alt="Genoma Sistema de Ensino" width={557} height={120} className="h-10 w-auto" />
        <div className="text-right">
          <h2 className="text-base font-bold text-genoma-700">RELATÓRIO DIÁRIO DE FREQUÊNCIA</h2>
          <p className="text-[11px] text-neutral-500">Colégio Genoma Timóteo</p>
        </div>
      </div>
      <p className="mt-3 text-[12px]">
        <span className="text-neutral-500">Dia: </span>
        <strong className="capitalize">
          {diaSemana(d.data)}, {fmtData(d.data)}
        </strong>
        {!d.util && <span className="ml-2 rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] font-semibold">{d.motivo}</span>}
      </p>

      <table className="mt-3 w-full border-collapse text-[11px]">
        <thead>
          <tr className="bg-genoma-500 text-white">
            <th className="border border-genoma-600 px-2 py-1 text-left">Turma</th>
            <th className="border border-genoma-600 px-2 py-1 text-left">Quem lançou</th>
            <th className="w-12 border border-genoma-600 px-1 py-1 text-center">Alunos</th>
            <th className="w-9 border border-genoma-600 px-1 py-1 text-center">P</th>
            <th className="w-9 border border-genoma-600 px-1 py-1 text-center">F</th>
            <th className="w-9 border border-genoma-600 px-1 py-1 text-center">J</th>
          </tr>
        </thead>
        <tbody>
          {d.turmas.map((t, i) => (
            <tr key={t.id} className={i % 2 ? "bg-neutral-50" : ""}>
              <td className="border border-neutral-300 px-2 py-[3px] font-medium">{rotuloTurma(t)}</td>
              <td className="border border-neutral-300 px-2 py-[3px]">
                {t.lancada ? (
                  <>
                    {t.professores.join(", ")}
                    {t.por_coordenacao.length > 0 && <span className="text-laranja-600"> (pela coordenação)</span>}
                  </>
                ) : (
                  <span className="font-semibold text-red-600">não lançou</span>
                )}
              </td>
              <td className="border border-neutral-300 px-1 py-[3px] text-center">{t.total_alunos}</td>
              <td className="border border-neutral-300 px-1 py-[3px] text-center">{t.lancada ? t.presentes : "—"}</td>
              <td className={`border border-neutral-300 px-1 py-[3px] text-center ${t.faltas.length ? "font-bold text-red-600" : ""}`}>{t.lancada ? t.faltas.length : "—"}</td>
              <td className="border border-neutral-300 px-1 py-[3px] text-center">{t.lancada ? t.justificadas.length : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-[11px] text-neutral-700">
        <strong>Resumo:</strong> {lancadas} de {d.turmas.length} turmas lançadas · {tot.p} presentes · {tot.f} faltas · {tot.j} justificadas.
      </p>

      {comOcorrencia.length > 0 && (
        <div className="mt-4">
          <h3 className="mb-1.5 text-[12px] font-bold text-genoma-700">Faltas e justificativas por turma</h3>
          <div className="space-y-2.5">
            {comOcorrencia.map((t) => (
              <div key={t.id} className="break-inside-avoid rounded border border-neutral-300 px-2.5 py-1.5">
                <p className="font-bold">{rotuloTurma(t)}</p>
                {t.faltas.length > 0 && (
                  <p>
                    <span className="font-semibold text-red-600">Faltas ({t.faltas.length}): </span>
                    {t.faltas.map((a) => a.nome).join("; ")}
                  </p>
                )}
                {t.justificadas.length > 0 && (
                  <p>
                    <span className="font-semibold text-laranja-600">Justificadas ({t.justificadas.length}): </span>
                    {t.justificadas.map((a) => (a.observacao ? `${a.nome} (${a.observacao})` : a.nome)).join("; ")}
                  </p>
                )}
                {t.divergentes.length > 0 && (
                  <p>
                    <span className="font-semibold text-neutral-700">{t.divergentes.length === 1 ? "Não lançado" : "Não lançados"} ({t.divergentes.length}): </span>
                    {t.divergentes.map((a) => a.nome).join("; ")}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="mt-4 border-t border-neutral-200 pt-2 text-[10px] text-neutral-400">
        Gerado em {fmtDataHora(geradoEm)} por {por} · P = presente · F = falta · J = falta justificada · Rede Genoma Sistema de Ensino · Documento interno de gestão
      </p>
    </div>
  );
}

export default function RelatorioDia() {
  const router = useRouter();
  const params = useSearchParams();
  const data = params.get("data") || hojeBR();
  const [sessao, setSessao] = useState<Sessao | null>(null);
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState("");
  const [geradoEm] = useState(() => new Date());

  useEffect(() => {
    const s = lerSessao();
    if (!s) router.replace("/frequencia");
    else setSessao(s);
  }, [router]);

  useEffect(() => {
    if (!sessao) return;
    let vivo = true;
    setDados(null);
    setErro("");
    api<Dados>(`/relatorio-dia?data=${data}`)
      .then((d) => vivo && setDados({ ...d, turmas: ordenarTurmas(d.turmas) }))
      .catch((e) => {
        if (!vivo) return;
        if (e instanceof ApiError && e.status === 401) {
          limparSessao();
          router.replace("/frequencia?expirou=1");
        } else setErro(e instanceof Error ? e.message : "Não foi possível carregar o relatório.");
      });
    return () => {
      vivo = false;
    };
  }, [sessao, data, router]);

  const ir = (nova: string) => router.replace(`/frequencia/relatorio-dia?data=${nova}`);
  const imprimir = () => {
    const anterior = document.title;
    document.title = `Frequencia_dia_${data}`;
    const restaurar = () => {
      document.title = anterior;
      window.removeEventListener("afterprint", restaurar);
    };
    window.addEventListener("afterprint", restaurar);
    window.print();
  };
  const sair = () => {
    limparSessao();
    router.replace("/frequencia");
  };

  return (
    <AreaShell sessao={sessao} sair={sair} titulo="Relatório do dia" subtitulo="Frequência do dia em uma folha. Use “Imprimir / Salvar PDF” e escolha “Salvar como PDF”." largura="max-w-5xl">
      <div className="mb-5 grid grid-cols-2 gap-2 print:hidden sm:flex sm:flex-wrap sm:items-center [&>*]:justify-center [&>*]:px-3 sm:[&>*]:px-4">
        <Link href={sessao?.usuario.tipo === "coordenacao" ? "/frequencia/coordenacao#relatorios" : "/frequencia/professor"} className="btn-hover inline-flex items-center gap-2 rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-bold text-neutral-700 hover:bg-neutral-50">
          <Icone nome="esquerda" /> Voltar
        </Link>
        <Botao variante="secundario" onClick={() => ir(addDias(data, -1))} aria-label="Dia anterior">
          <Icone nome="esquerda" /> Dia anterior
        </Botao>
        <Botao variante="secundario" onClick={() => ir(addDias(data, 1))} disabled={data >= hojeBR()}>
          Próximo dia <Icone nome="direita" />
        </Botao>
        <Botao variante="laranja" onClick={imprimir} disabled={!dados} className="sm:ml-auto">
          <Icone nome="imprimir" /> Imprimir / Salvar PDF
        </Botao>
      </div>
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {!dados && !erro && <Spinner texto="Montando o relatório…" />}
      {dados && (
        <>
          <Card className="anim-sobe bg-neutral-100 p-3 sm:p-5">
<DocumentPreview>
            <Documento d={dados} por={sessao?.usuario.nome ?? ""} geradoEm={geradoEm} />
          </DocumentPreview>
</Card>
          <PrintPortal>
            <Documento d={dados} por={sessao?.usuario.nome ?? ""} geradoEm={geradoEm} />
          </PrintPortal>
        </>
      )}
    </AreaShell>
  );
}
