"use client";

/*
 * Cronograma Semanal de Estudos — folha 16:9 (1280 × 720 px) no estilo "caderno" do modelo da psicologia:
 * logo no topo, "NOME – TURMA" no canto, título e uma caixa arredondada por dia da semana.
 * Medidas tiradas do PDF de referência.
 */

import { useEffect, useMemo, useState } from "react";
import { DocRoot, Page } from "@/components/document/primitives";
import { BASELINE, outfit } from "@/lib/fonts";
import { str } from "@/lib/format";
import type { ReportDocumentProps } from "@/reports/types";
import { DAYS, scheduleLines } from "./schedule";

export const PAGE = { w: 1280, h: 720 };

const PAPER = "#F3F3EB";
const RULE = "#BBBBB5";
const MARGIN = "#9E9E98";
const BOX_FILL = "#F5F5F5";
const INK = "#202020";

/** Caixas: 3 em cima e 2 embaixo (centralizadas), como no modelo. */
const BOX_W = 310;
const TOP = [246, 592, 938].map((x) => ({ x, y: 150, w: BOX_W, h: 250 }));
const BOTTOM = [359, 825].map((x) => ({ x, y: 416, w: BOX_W, h: 276 }));
const BOXES = [...TOP, ...BOTTOM];

const MAX_LINE_H = 17.6;
const MAX_FONT = 13;
const MIN_FONT = 8.5;
const PAD_X = 13;
const HEADER_H = 43; // espaço do título do dia dentro da caixa (a lista começa logo abaixo)

let canvas: HTMLCanvasElement | null = null;
function textWidth(text: string, font: string): number {
  canvas ??= document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return text.length * 7;
  ctx.font = font;
  return ctx.measureText(text).width;
}

/** Tamanho de fonte e altura de linha que fazem as linhas caberem na caixa. */
function fit(lines: string[], boxW: number, boxH: number, family: string, fontsVersion: number) {
  void fontsVersion;
  const n = Math.max(lines.length, 1);
  const lineH = Math.min(MAX_LINE_H, (boxH - HEADER_H - 12) / n);
  let size = Math.min(MAX_FONT, lineH * 0.8);
  const avail = boxW - PAD_X * 2;
  let widest = 0;
  for (const l of lines) widest = Math.max(widest, textWidth(l, `400 ${size}px ${family}`));
  if (widest > avail) size = Math.max(MIN_FONT, (size * avail) / widest);
  return { size, lineH };
}

function useFontsVersion(): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    let alive = true;
    const bump = () => alive && setV((n) => n + 1);
    document.fonts?.ready.then(bump);
    document.fonts?.addEventListener?.("loadingdone", bump);
    return () => {
      alive = false;
      document.fonts?.removeEventListener?.("loadingdone", bump);
    };
  }, []);
  return v;
}

function headerName(nome: string, turma: string): string {
  return [nome.trim(), turma.trim()].filter(Boolean).join(" – ").toUpperCase();
}

export default function CronogramaDocument({ data }: ReportDocumentProps) {
  const family = outfit.style.fontFamily;
  const fontsVersion = useFontsVersion();
  const nameText = headerName(str(data, "nome"), str(data, "turma"));
  const nameSize = nameText.length <= 19 ? 30 : Math.max(15, (30 * 19) / nameText.length);

  const days = useMemo(() => DAYS.map((d) => ({ ...d, lines: scheduleLines(data[d.id]) })), [data]);

  return (
    <DocRoot fontFamily={family} baseline={BASELINE.outfit}>
      {/* sem isso a impressão usaria a folha A4 em pé */}
      <style>{"@media print { @page { size: 338.667mm 190.5mm; margin: 0; } }"}</style>
      <Page width={PAGE.w} height={PAGE.h} kind="slide" background={PAPER}>
        {/* caderno: linhas, margem e furos */}
        {Array.from({ length: 10 }, (_, k) => (
          <div key={`l${k}`} style={{ position: "absolute", left: 0, top: 68 + 70 * k, width: PAGE.w, height: 2, background: RULE }} />
        ))}
        <div style={{ position: "absolute", left: 196, top: 0, width: 2, height: PAGE.h, background: MARGIN }} />
        {Array.from({ length: 11 }, (_, k) => (
          <div key={`h${k}`} style={{ position: "absolute", left: 34, top: 13 + 70 * k, width: 40, height: 40, borderRadius: "50%", background: "#fff" }} />
        ))}

        {/* cabeçalho */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/logo-header.png"
          alt="Genoma Sistema de Ensino"
          style={{ position: "absolute", left: 529, top: 15, width: 223, height: 48 }}
        />
        <div
          style={{
            position: "absolute",
            right: 10,
            top: 20,
            width: 360,
            textAlign: "right",
            whiteSpace: "nowrap",
            fontSize: nameSize,
            lineHeight: "40px",
            fontWeight: 400,
            color: INK,
          }}
        >
          {nameText}
        </div>
        <div
          style={{
            position: "absolute",
            top: 91,
            left: 13,
            width: PAGE.w,
            textAlign: "center",
            fontFamily: "var(--font-anton), Impact, sans-serif",
            fontSize: 50,
            lineHeight: "50px",
            letterSpacing: "0.045em",
            color: "#3A3A3A",
          }}
        >
          CRONOGRAMA SEMANAL DE ESTUDOS
        </div>

        {/* um quadro por dia */}
        {days.map((d, i) => {
          const b = BOXES[i];
          const { size, lineH } = fit(d.lines, b.w, b.h, family, fontsVersion);
          return (
            <div
              key={d.id}
              data-day={d.id}
              style={{
                position: "absolute",
                left: b.x,
                top: b.y,
                width: b.w,
                height: b.h,
                boxSizing: "border-box",
                border: "3px solid #000",
                borderRadius: 38,
                background: BOX_FILL,
                color: INK,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  marginTop: 3,
                  textAlign: "center",
                  fontSize: 26,
                  lineHeight: "34px",
                  textDecoration: "underline",
                  textUnderlineOffset: 3,
                  textDecorationThickness: 1.5,
                }}
              >
                {d.label}
              </div>
              <div style={{ margin: `3px ${PAD_X - 3}px 0` }}>
                {d.lines.map((line, k) => (
                  <div
                    key={k}
                    style={{
                      height: lineH,
                      lineHeight: `${lineH}px`,
                      fontSize: size,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                    }}
                  >
                    {line}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </Page>
    </DocRoot>
  );
}
