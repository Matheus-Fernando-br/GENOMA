import { BrowserMultiFormatReader } from "@zxing/browser";
import { BarcodeFormat, DecodeHintType } from "@zxing/library";
import { scanItf, toGray } from "./barcode-scan";
import { isAcceptedItf, isBoletoBancario, isConvenioShape } from "./boleto";

export interface Reading {
  text: string;
  format: string;
  /** Conferido por dígito verificador: pode ser aceito já na primeira leitura. */
  verified: boolean;
  /** Quantas linhas de varredura concordaram (só no leitor ITF). */
  votes: number;
}

/** ITF fica de fora: é lido pelo leitor próprio (barcode-scan), que valida o dígito verificador. */
const ZXING_FORMATS = [
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.CODE_128,
  BarcodeFormat.CODE_39,
  BarcodeFormat.CODE_93,
  BarcodeFormat.CODABAR,
];

const ZXING_LABEL: Record<number, string> = {
  [BarcodeFormat.EAN_13]: "EAN-13",
  [BarcodeFormat.EAN_8]: "EAN-8",
  [BarcodeFormat.UPC_A]: "UPC-A",
  [BarcodeFormat.UPC_E]: "UPC-E",
  [BarcodeFormat.CODE_128]: "Code 128",
  [BarcodeFormat.CODE_39]: "Code 39",
  [BarcodeFormat.CODE_93]: "Code 93",
  [BarcodeFormat.CODABAR]: "Codabar",
};

/** Formatos cujo checksum o ZXing já confere. */
const ZXING_CHECKED = new Set<number>([
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.CODE_128,
]);

const acceptItf = (t: string) => isAcceptedItf(t) || isConvenioShape(t);

export interface BarcodeReader {
  /** Lê o código de barras mais evidente no canvas, ou null. */
  read(canvas: HTMLCanvasElement): Reading | null;
}

export function createBarcodeReader(): BarcodeReader {
  const hints = new Map<DecodeHintType, unknown>([
    [DecodeHintType.POSSIBLE_FORMATS, ZXING_FORMATS],
    [DecodeHintType.TRY_HARDER, true],
  ]);
  const zxing = new BrowserMultiFormatReader(hints);

  return {
    read(canvas) {
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx || canvas.width === 0 || canvas.height === 0) return null;

      // 1) Boletos (ITF): leitor próprio, tolerante a molduras coladas, inclinação e barras finas.
      const { width, height } = canvas;
      const gray = toGray(ctx.getImageData(0, 0, width, height).data, width, height);
      const [top] = scanItf(gray, width, height, { accept: acceptItf });
      if (top) {
        const bancario = isBoletoBancario(top.text);
        return {
          text: top.text,
          format: bancario || isAcceptedItf(top.text) ? "Boleto (ITF)" : "ITF (2 de 5)",
          verified: isAcceptedItf(top.text),
          votes: top.votes,
        };
      }

      // 2) Demais formatos (EAN, UPC, Code 128…): ZXing.
      try {
        const r = zxing.decodeFromCanvas(canvas);
        const fmt = r.getBarcodeFormat();
        return {
          text: r.getText().trim(),
          format: ZXING_LABEL[fmt] ?? "Código de barras",
          verified: ZXING_CHECKED.has(fmt),
          votes: 1,
        };
      } catch {
        return null;
      }
    },
  };
}

/** Lê o código de barras de uma foto/imagem enviada pelo usuário. */
export async function readBarcodeFromFile(file: File, reader: BarcodeReader): Promise<Reading | null> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    // Fotos de celular são grandes: reduz para ~3000 px no maior lado, o suficiente para barras finas.
    const k = Math.min(1, 3000 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * k);
    canvas.height = Math.round(bitmap.height * k);
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return reader.read(canvas);
  } finally {
    bitmap.close();
  }
}
