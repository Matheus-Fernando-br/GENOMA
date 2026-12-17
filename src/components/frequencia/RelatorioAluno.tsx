"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import DocumentPreview from "@/components/workspace/DocumentPreview";
import PrintPortal from "@/components/workspace/PrintPortal";
import { ApiError, api, lerSessao, limparSessao, type Sessao } from "@/lib/frequencia/api";
import { diaSemanaCurto, fmtData, fmtDataHora, hojeBR } from "@/lib/frequencia/datas";
import { rotuloTurma, type FichaAluno as Ficha } from "@/lib/frequencia/tipos";
import Icone from "./icones";
import AreaShell from "./AreaShell";
import { situacao } from "./coord/FichaAluno";
import { Aviso, Botao, Card, Spinner } from "./ui";

const COR: Record<string, string> = { P: "text-genoma-700", F: "font-bold text-red-600", J: "font-bold text-laranja-600", "*": "font-bold text-neutral-700" };

function Documento({ f, por, geradoEm }: { f: Ficha; por: string; geradoEm: Date }) {
  const a = f.aluno;
  const t = a.turma;
  return (
    <div className="doc-root report-flow mx-auto w-full max-w-[794px] bg-white p-6 text-[12px] leading-snug text-neutral-900 print:p-0">
      <style>{"@media print { @page { size: A4; margin: 12mm; } }"}</style>
      <div className="flex items-start justify-between gap-4 border-b-2 border-laranja-500 pb-3">
        <Image src="/brand/logo-header.png" alt="Genoma Sistema de Ensino" width={557} height={120} className="h-10 w-auto" />
        <div className="text-right">
          <h2 className="text-base font-bold text-genoma-700">RELATÓRIO DE FREQUÊNCIA DO ALUNO</h2>
          <p className="text-[11px] text-neutral-500">Colégio Genoma Timóteo</p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 rounded border border-neutral-300 p-2.5 text-[12px] sm:grid-cols-3">
        <p className="col-span-2 sm:col-span-3">
          <span className="text-neutral-500">Aluno: </span>
          <strong className="text-[13px]">{a.nome}</strong>
        </p>
        <p><span className="text-neutral-500">Turma: </span><strong>{t ? rotuloTurma({ nome: t.nome }) : "—"}</strong></p>
        <p><span className="text-neutral-500">Série: </span><strong>{t?.serie ?? "—"}</strong></p>
        <p><span className="text-neutral-500">Turno: </span><strong>{t?.turno ? t.turno.charAt(0) + t.turno.slice(1).toLowerCase() : "—"}</strong></p>
        <p><span className="text-neutral-500">Matrícula: </span><strong>{a.matricula ?? "—"}</strong></p>
        <p><span className="text-neutral-500">Ano letivo: </span><strong>{t?.ano_letivo ?? "—"}</strong></p>
        <p><span className="text-neutral-500">Situação: </span><strong>{a.ativo ? "Ativo" : `Saiu ${a.saida_em ? fmtData(a.saida_em) : ""}`}</strong></p>
      </div>

      <p className="mt-3">
        <span className="text-neutral-500">Período: </span>
        <strong>
          {fmtData(f.de)}
          {f.de !== f.ate && ` a ${fmtData(f.ate)}`}
        </strong>
      </p>

      <div className="mt-2 grid grid-cols-5 gap-2 text-center">
        {[
          ["Dias lançados", f.resumo.dias_letivos],
          ["Presentes", f.resumo.presentes],
          ["Faltas", f.resumo.faltas],
          ["Justificadas", f.resumo.justificadas],
          ["Presença", f.resumo.percentual === null ? "—" : `${f.resumo.percentual}%`],
        ].map(([r, v]) => (
          <div key={String(r)} className="rounded border border-neutral-300 py-1.5">
            <p className="text-[10px] text-neutral-500 uppercase">{r}</p>
            <p className="text-base font-bold">{v}</p>
          </div>
        ))}
      </div>
      {f.resumo.sem_registro > 0 && <p className="mt-1 text-[10px] text-neutral-500">{f.resumo.sem_registro} dia(s) de aula sem lançamento de frequência no período.</p>}

      <table className="mt-3 w-full border-collapse text-[11px]">
        <thead>
          <tr className="bg-genoma-500 text-white">
            <th className="w-[84px] border border-genoma-600 px-2 py-1 text-left">Data</th>
            <th className="w-[104px] border border-genoma-600 px-2 py-1 text-left">Situação</th>
            <th className="w-12 border border-genoma-600 px-1 py-1 text-center">Turma</th>
            <th className="border border-genoma-600 px-2 py-1 text-left">Lançado por</th>
            <th className="border border-genoma-600 px-2 py-1 text-left">Observação</th>
          </tr>
        </thead>
        <tbody>
          {f.dias.map((d, i) => {
            const s = d.status === "*" ? { texto: "Não lançado", cor: "neutro" as const } : situacao(d.status, d.util || d.sem_aula === null ? null : d.sem_aula);
            return (
              <tr key={d.data} className={i % 2 ? "bg-neutral-50" : ""}>
                <td className="border border-neutral-300 px-2 py-[3px] tabular-nums">
                  {diaSemanaCurto(d.data)} {fmtData(d.data)}
                </td>
                <td className={`border border-neutral-300 px-2 py-[3px] ${d.status ? COR[d.status] : "text-neutral-400"}`}>{s.texto}</td>
                <td className="border border-neutral-300 px-1 py-[3px] text-center">{d.turma ?? ""}</td>
                <td className="border border-neutral-300 px-2 py-[3px]">
                  {d.professores.join(", ")}
                  {d.por_coordenacao && <span className="text-laranja-600"> (coordenação)</span>}
                </td>
                <td className="border border-neutral-300 px-2 py-[3px]">{d.observacoes.join(" · ")}</td>
              </tr>
            );
          })}
          {f.dias.length === 0 && (
            <tr>
              <td colSpan={5} className="border border-neutral-300 px-2 py-4 text-center text-neutral-500">
                Nenhum dia no período.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <p className="mt-4 border-t border-neutral-200 pt-2 text-[10px] text-neutral-400">
        Gerado em {fmtDataHora(geradoEm)} por {por} · Presença = presentes ÷ dias lançados · Rede Genoma Sistema de Ensino · Documento interno de gestão
      </p>
    </div>
  );
}

export default function RelatorioAluno() {
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const de = params.get("de") ?? "";
  const ate = params.get("ate") || hojeBR();
  const [sessao, setSessao] = useState<Sessao | null>(null);
  const [f, setF] = useState<Ficha | null>(null);
  const [erro, setErro] = useState("");
  const [geradoEm] = useState(() => new Date());

  useEffect(() => {
    const s = lerSessao();
    if (!s) router.replace("/frequencia");
    else if (s.usuario.tipo !== "coordenacao") router.replace("/frequencia/professor");
    else setSessao(s);
  }, [router]);

  useEffect(() => {
    if (!sessao || !id) return;
    let vivo = true;
    setF(null);
    setErro("");
    api<Ficha>(`/coord/alunos/${id}/frequencia?${de ? `de=${de}&` : ""}ate=${ate}`)
      .then((x) => vivo && setF(x))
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
  }, [sessao, id, de, ate, router]);

  const imprimir = () => {
    const anterior = document.title;
    document.title = `Frequencia_${(f?.aluno.nome ?? "aluno").split(" ")[0]}_${f?.de ?? ""}_${f?.ate ?? ""}`;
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
    <AreaShell sessao={sessao} sair={sair} titulo="Relatório do aluno" subtitulo="Use “Imprimir / Salvar PDF” e escolha “Salvar como PDF”." largura="max-w-5xl">
      <div className="mb-5 grid grid-cols-2 gap-2 print:hidden sm:flex sm:flex-wrap sm:items-center [&>*]:justify-center [&>*]:px-3 sm:[&>*]:px-4">
        <Link href="/frequencia/coordenacao#alunos" className="btn-hover inline-flex items-center gap-2 rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-bold text-neutral-700 hover:bg-neutral-50">
          <Icone nome="esquerda" /> Voltar
        </Link>
        <Botao variante="laranja" onClick={imprimir} disabled={!f} className="sm:ml-auto">
          <Icone nome="imprimir" /> Imprimir / Salvar PDF
        </Botao>
      </div>
      {!id && <Aviso tipo="erro">Abra um aluno na aba “Alunos” para gerar o relatório.</Aviso>}
      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {id && !f && !erro && <Spinner texto="Montando o relatório…" />}
      {f && (
        <>
          <Card className="anim-sobe bg-neutral-100 p-3 sm:p-5">
<DocumentPreview>
            <Documento f={f} por={sessao?.usuario.nome ?? ""} geradoEm={geradoEm} />
          </DocumentPreview>
</Card>
          <PrintPortal>
            <Documento f={f} por={sessao?.usuario.nome ?? ""} geradoEm={geradoEm} />
          </PrintPortal>
        </>
      )}
    </AreaShell>
  );
}
