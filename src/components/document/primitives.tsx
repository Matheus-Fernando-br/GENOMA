"use client";

/*
 * Primitivas de layout dos documentos.
 *
 * Cada página é uma folha A4 de 794 × 1123 px (96 dpi = 210 × 297 mm) e todos os
 * elementos são posicionados de forma absoluta, com coordenadas medidas nos modelos
 * .docx originais. Textos são posicionados pela linha de base (`y`), como no Word,
 * o que garante que o preenchimento nunca empurre ou desalinhe o restante do layout.
 */

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

export const PAGE_W = 794;
export const PAGE_H = 1123;

/** Cor padrão do texto preenchido pelo usuário. */
export const FILL_COLOR = "#1a1a1a";

interface DocContextValue {
  fontFamily: string;
  baseline: number;
  fontsVersion: number;
  report?: (id: string, overflow: boolean) => void;
}

const DocContext = createContext<DocContextValue>({
  fontFamily: "sans-serif",
  baseline: 0.85,
  fontsVersion: 0,
});

export const OverflowContext = createContext<((id: string, overflow: boolean) => void) | undefined>(
  undefined,
);

export function DocRoot({
  fontFamily,
  baseline,
  children,
}: {
  fontFamily: string;
  baseline: number;
  children: ReactNode;
}) {
  const report = useContext(OverflowContext);
  const [fontsVersion, setFontsVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    document.fonts?.ready.then(() => alive && setFontsVersion((v) => v + 1));
    const onLoad = () => alive && setFontsVersion((v) => v + 1);
    document.fonts?.addEventListener?.("loadingdone", onLoad);
    return () => {
      alive = false;
      document.fonts?.removeEventListener?.("loadingdone", onLoad);
    };
  }, []);

  const value = useMemo(
    () => ({ fontFamily, baseline, fontsVersion, report }),
    [fontFamily, baseline, fontsVersion, report],
  );

  return (
    <DocContext.Provider value={value}>
      <div className="doc-root" style={{ fontFamily }}>
        {children}
      </div>
    </DocContext.Provider>
  );
}

export function Page({
  children,
  width = PAGE_W,
  height = PAGE_H,
  kind = "a4",
  background = "#fff",
}: {
  children: ReactNode;
  width?: number;
  height?: number;
  /** "a4" (em pé) ou "slide" (16:9): define o tamanho da folha na impressão */
  kind?: "a4" | "slide";
  background?: string;
}) {
  return (
    <div
      className="doc-page"
      data-size={kind}
      style={{
        position: "relative",
        width,
        height,
        overflow: "hidden",
        background,
        color: "#333",
      }}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ formas */

export function HLine({
  x,
  y,
  w,
  color = "#AEAEAE",
  t = 1,
}: {
  x: number;
  y: number;
  w: number;
  color?: string;
  t?: number;
}) {
  return <div style={{ position: "absolute", left: x, top: y, width: w, height: t, background: color }} />;
}

export function VLine({ x, y, h, color, t = 1 }: { x: number; y: number; h: number; color: string; t?: number }) {
  return <div style={{ position: "absolute", left: x, top: y, width: t, height: h, background: color }} />;
}

export function Rect({
  x,
  y,
  w,
  h,
  fill,
  border,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  fill?: string;
  border?: string;
}) {
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: h,
        background: fill,
        border,
        boxSizing: "border-box",
      }}
    />
  );
}

/** Caixa de seleção (☐). Quando marcada, recebe um "X" no interior. */
export function CheckBox({
  x,
  y,
  size = 11,
  checked = false,
  color = "#BF7129",
  stroke = 1,
}: {
  x: number;
  y: number;
  size?: number;
  checked?: boolean;
  color?: string;
  stroke?: number;
}) {
  const p = size * 0.22;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      style={{ position: "absolute", left: x, top: y, overflow: "visible" }}
      aria-hidden
    >
      <rect
        x={stroke / 2}
        y={stroke / 2}
        width={size - stroke}
        height={size - stroke}
        fill="none"
        stroke={color}
        strokeWidth={stroke}
      />
      {checked && (
        <path
          d={`M${p} ${p} L${size - p} ${size - p} M${size - p} ${p} L${p} ${size - p}`}
          stroke={FILL_COLOR}
          strokeWidth={Math.max(1.4, size / 8)}
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

/* ----------------------------------------------------------------- textos */

export interface TextStyle {
  size: number;
  weight?: number;
  color?: string;
  /** letter-spacing em px */
  ls?: number;
  /** word-spacing em px */
  ws?: number;
  font?: string;
}

function textCss(s: TextStyle): CSSProperties {
  return {
    fontSize: s.size,
    fontWeight: s.weight ?? 400,
    color: s.color,
    letterSpacing: s.ls,
    wordSpacing: s.ws,
    fontFamily: s.font,
  };
}

/** Uma linha de texto com a linha de base em `y`. */
export function Txt({
  x = 0,
  y,
  w,
  align = "left",
  children,
  ...style
}: TextStyle & {
  x?: number;
  y: number;
  w?: number;
  align?: "left" | "center" | "right";
  children: ReactNode;
}) {
  const { baseline } = useContext(DocContext);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y - style.size * baseline,
        width: w,
        height: style.size,
        lineHeight: 1,
        whiteSpace: "pre",
        textAlign: align,
        ...textCss(style),
      }}
    >
      {children}
    </div>
  );
}

/** Parágrafo com quebra automática; `y` é a linha de base da primeira linha. */
export function Para({
  x,
  y,
  w,
  lh,
  align = "left",
  children,
  ...style
}: TextStyle & {
  x: number;
  y: number;
  w: number;
  lh: number;
  align?: "left" | "center" | "justify";
  children: ReactNode;
}) {
  const { baseline } = useContext(DocContext);
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y - (lh - style.size) / 2 - style.size * baseline,
        width: w,
        lineHeight: `${lh}px`,
        textAlign: align,
        textAlignLast: align === "justify" ? "left" : undefined,
        ...textCss(style),
      }}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------- medição de texto */

let canvas: HTMLCanvasElement | null = null;

function measurer(font: string) {
  if (typeof document === "undefined") return null;
  canvas ??= document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.font = font;
  return (t: string) => ctx.measureText(t).width;
}

/** Quebra o texto em linhas que cabem em `width`, respeitando quebras manuais. */
export function wrapText(text: string, font: string, width: number): string[] {
  const measure = measurer(font);
  const paragraphs = text.replace(/\r/g, "").split("\n");
  if (!measure) return paragraphs;
  const lines: string[] = [];
  for (const paragraph of paragraphs) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let line = "";
    for (let word of words) {
      // palavra maior que a linha: quebra por caracteres
      while (measure(word) > width) {
        let i = word.length - 1;
        while (i > 1 && measure(word.slice(0, i)) > width) i--;
        if (line) {
          lines.push(line);
          line = "";
        }
        lines.push(word.slice(0, i));
        word = word.slice(i);
      }
      const candidate = line ? `${line} ${word}` : word;
      if (measure(candidate) <= width) line = candidate;
      else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  // remove linhas vazias no final
  while (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

function useOverflowReport(id: string, overflow: boolean) {
  const { report } = useContext(DocContext);
  useEffect(() => {
    report?.(id, overflow);
  }, [report, id, overflow]);
  useEffect(() => () => report?.(id, false), [report, id]);
}

function useFont(size: number, weight: number) {
  const { fontFamily, fontsVersion } = useContext(DocContext);
  return { font: `${weight} ${size}px ${fontFamily}`, fontsVersion };
}

/**
 * Valor preenchido em uma única linha (sobre um traço do modelo).
 * Se o texto não couber em `w`, é sinalizado como excedente no formulário.
 */
export function Fill({
  id,
  x,
  y,
  w,
  value,
  size = 12.5,
  weight = 400,
  color = FILL_COLOR,
  align = "left",
}: {
  id: string;
  x: number;
  y: number;
  w: number;
  value: string;
  size?: number;
  weight?: number;
  color?: string;
  align?: "left" | "center";
}) {
  const { font, fontsVersion } = useFont(size, weight);
  const overflow = useMemo(() => {
    if (!value) return false;
    const m = measurer(font);
    return m ? m(value) > w : false;
  }, [value, font, w, fontsVersion]);
  useOverflowReport(id, overflow);
  if (!value) return null;
  return (
    <Txt x={x} y={y} w={w} size={size} weight={weight} color={color} align={align}>
      <span style={{ display: "block", overflow: "hidden", textOverflow: "clip" }}>{value}</span>
    </Txt>
  );
}

/** Quebra `value` em linhas de largura `w` e sinaliza excedente acima de `capacity` linhas. */
export function useWrappedLines(
  id: string,
  value: string,
  w: number,
  capacity: number,
  size = 12.5,
  weight = 400,
): string[] {
  const { font, fontsVersion } = useFont(size, weight);
  const lines = useMemo(
    () => (value ? wrapText(value, font, w) : []),
    [value, font, w, fontsVersion],
  );
  useOverflowReport(id, lines.length > capacity);
  return lines;
}

/** Escreve `lines[i]` sobre o traço `rules[i]`. */
export function LinesAt({
  x,
  w,
  lines,
  rules,
  size = 12.5,
  weight = 400,
  color = FILL_COLOR,
  lift = 6,
}: {
  x: number;
  w: number;
  lines: string[];
  rules: number[];
  size?: number;
  weight?: number;
  color?: string;
  lift?: number;
}) {
  return (
    <>
      {lines.slice(0, rules.length).map((line, i) => (
        <Txt key={i} x={x} y={rules[i] - lift} w={w} size={size} weight={weight} color={color}>
          {line}
        </Txt>
      ))}
    </>
  );
}

/**
 * Campo de várias linhas escrito sobre os traços do modelo: a linha `i` do texto
 * fica sobre o traço `rules[i]` (coordenada y do traço). Traços irregulares do
 * modelo são respeitados exatamente.
 */
export function RuledFill({
  id,
  value,
  rules,
  x,
  w,
  size = 12.5,
  weight = 400,
  color,
  lift,
}: {
  id: string;
  x: number;
  w: number;
  rules: number[];
  value: string;
  size?: number;
  weight?: number;
  color?: string;
  /** distância entre a linha de base do texto e o traço */
  lift?: number;
}) {
  const lines = useWrappedLines(id, value, w, rules.length, size, weight);
  return <LinesAt x={x} w={w} lines={lines} rules={rules} size={size} weight={weight} color={color} lift={lift} />;
}
