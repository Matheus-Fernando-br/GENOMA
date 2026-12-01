/*
 * Leitor de código de barras ITF (Interleaved 2 of 5) — o formato do código de boletos bancários.
 *
 * Não depende de bibliotecas. Diferenças em relação ao ZXing que tornam a leitura de fotos de
 * documentos impressos mais confiável:
 *  - testa TODOS os pontos de início possíveis da linha (o ZXing só tenta o primeiro padrão
 *    parecido, que muitas vezes é uma borda de tabela ao lado do código);
 *  - não exige margem em branco antes do código (boletos costumam ter a moldura colada nele);
 *  - mede as bordas das barras com precisão de sub-pixel, funcionando com barras de ~1,5 px;
 *  - varre linhas levemente inclinadas e lê o código de cabeça para baixo.
 */

export interface ItfHit {
  text: string;
  /** quantas linhas de varredura leram exatamente este número */
  votes: number;
}

/** Padrões ITF: posições (0–4) das 2 barras largas de cada dígito. */
const DIGIT_BY_WIDE_MASK: Record<number, number> = {
  [(1 << 2) | (1 << 3)]: 0,
  [(1 << 0) | (1 << 4)]: 1,
  [(1 << 1) | (1 << 4)]: 2,
  [(1 << 0) | (1 << 1)]: 3,
  [(1 << 2) | (1 << 4)]: 4,
  [(1 << 0) | (1 << 2)]: 5,
  [(1 << 1) | (1 << 2)]: 6,
  [(1 << 3) | (1 << 4)]: 7,
  [(1 << 0) | (1 << 3)]: 8,
  [(1 << 1) | (1 << 3)]: 9,
};

const MIN_DIGITS = 6;
const MAX_DIGITS = 60;

/** Converte RGBA (ImageData) em tons de cinza. */
export function toGray(rgba: Uint8ClampedArray, width: number, height: number): Uint8Array {
  const gray = new Uint8Array(width * height);
  for (let i = 0, j = 0; i < gray.length; i++, j += 4) {
    gray[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
  }
  return gray;
}

/* ----------------------------------------------------------------------------- bordas */

const BLOCK = 16;
const MIN_CONTRAST = 28;
/** Fração do contraste local que o gradiente precisa atingir para contar como borda. */
const EDGE_FRACTION = 0.16;

interface Edges {
  /** posições (sub-pixel) das transições, refinadas; índice par = início de barra preta, ímpar = fim */
  pos: Float32Array;
  /** posições dos picos de gradiente, sem refino (melhor em imagens muito desfocadas) */
  raw: Float32Array;
  count: number;
}

/**
 * Encontra as bordas branco↔preto de uma linha de amostras.
 *
 * Cada borda é o pico do gradiente (ponto de maior variação de brilho), refinado por parábola.
 * Diferente de um limiar fixo, isso não perde espaços estreitos e borrados — cuja amplitude é
 * menor que a do resto do código — e dá a mesma largura para barras e espaços.
 */
function findEdges(v: Float32Array, n: number, out: Edges, lo: Float32Array, hi: Float32Array, grad: Float32Array): void {
  const nb = Math.ceil(n / BLOCK);
  for (let b = 0; b < nb; b++) {
    let mn = 255;
    let mx = 0;
    const end = Math.min(n, (b + 1) * BLOCK);
    for (let i = b * BLOCK; i < end; i++) {
      const x = v[i];
      if (x < mn) mn = x;
      if (x > mx) mx = x;
    }
    lo[b] = mn;
    hi[b] = mx;
  }

  // diferença de 1 pixel (grad[i] fica entre as amostras i e i+1): resolve barras de menos de 2 px
  grad[n - 1] = 0;
  for (let i = 0; i < n - 1; i++) grad[i] = v[i + 1] - v[i];

  const pos = out.pos;
  let count = 0;
  // segmento atual de gradiente com o mesmo sinal
  let segSign = 0;
  let segPeak = 0;
  let segMag = 0;
  let prevSign = 0; // sinal da última borda emitida
  let prevMag = 0;

  const flush = () => {
    if (segSign === 0) return;
    const p = segPeak;
    // só vizinhos do mesmo sinal: o vizinho oposto é a borda seguinte, não parte deste pico
    const dm = Math.max(0, segSign * grad[p - 1]);
    const d0 = Math.abs(grad[p]);
    const dp = Math.max(0, segSign * grad[p + 1]);
    const den = dm - 2 * d0 + dp;
    const off = den !== 0 ? (0.5 * (dm - dp)) / den : 0;
    const x = p + 0.5 + Math.max(-0.5, Math.min(0.5, off));

    if (segSign === prevSign) {
      // duas bordas seguidas do mesmo tipo: mantém a mais forte
      if (segMag > prevMag && count > 0) {
        pos[count - 1] = x;
        prevMag = segMag;
      }
    } else if (segSign < 0 || count > 0) {
      // a sequência precisa começar numa borda descendente (branco → preto)
      if (count < pos.length) pos[count++] = x;
      prevSign = segSign;
      prevMag = segMag;
    }
    segSign = 0;
  };

  for (let i = 1; i < n - 1; i++) {
    const b = (i / BLOCK) | 0;
    let wlo = 255;
    let whi = 0;
    for (let k = Math.max(0, b - 2); k <= Math.min(nb - 1, b + 2); k++) {
      if (lo[k] < wlo) wlo = lo[k];
      if (hi[k] > whi) whi = hi[k];
    }
    const contrast = whi - wlo;
    const d = grad[i];
    const mag = d < 0 ? -d : d;

    if (contrast < MIN_CONTRAST || mag < contrast * EDGE_FRACTION) {
      flush();
      continue;
    }
    const sign = d < 0 ? -1 : 1;
    if (segSign !== 0 && sign !== segSign) flush();
    if (segSign === 0) {
      segSign = sign;
      segPeak = i;
      segMag = mag;
    } else if (mag > segMag) {
      segPeak = i;
      segMag = mag;
    }
  }
  flush();
  out.count = count;
  out.raw.set(pos.subarray(0, count));
  refineEdges(v, n, out);
}

/** Maior (max=true) ou menor valor das amostras entre a e b (usa a amostra mais próxima se não houver). */
function extreme(v: Float32Array, n: number, a: number, b: number, max: boolean): number {
  const i0 = Math.max(0, Math.ceil(a));
  const i1 = Math.min(n - 1, Math.floor(b));
  if (i1 < i0) return v[Math.max(0, Math.min(n - 1, Math.round((a + b) / 2)))];
  let r = v[i0];
  for (let i = i0 + 1; i <= i1; i++) r = max ? Math.max(r, v[i]) : Math.min(r, v[i]);
  return r;
}

/**
 * Reposiciona cada borda no ponto em que o sinal cruza o nível médio entre o mínimo e o máximo dos
 * trechos vizinhos. Barras e espaços de ~2 px têm amplitude reduzida pelo desfoque; usar os extremos
 * reais de cada vizinhança mantém a largura medida fiel (o pico do gradiente a distorce).
 */
function refineEdges(v: Float32Array, n: number, edges: Edges): void {
  const count = edges.count;
  if (count === 0) return;
  const orig = edges.pos.slice(0, count);
  for (let k = 0; k < count; k++) {
    const x = orig[k];
    const falling = k % 2 === 0; // branco → preto
    const xl = k > 0 ? orig[k - 1] : x - 6;
    const xr = k < count - 1 ? orig[k + 1] : x + 6;
    const left = extreme(v, n, xl, x, falling);
    const right = extreme(v, n, x, xr, !falling);
    const level = (left + right) / 2;

    let best = -1;
    let bestDist = 3;
    const j0 = Math.max(0, Math.floor(x) - 2);
    const j1 = Math.min(n - 2, Math.floor(x) + 2);
    for (let j = j0; j <= j1; j++) {
      const a = v[j];
      const b = v[j + 1];
      const cross = falling ? a >= level && b < level : a <= level && b > level;
      if (!cross) continue;
      const pos = j + (a - level) / (a - b);
      const dist = Math.abs(pos - x);
      if (dist < bestDist) {
        bestDist = dist;
        best = pos;
      }
    }
    if (best >= 0) edges.pos[k] = best;
  }
  // mantém a ordem estritamente crescente
  for (let k = 1; k < count; k++) if (edges.pos[k] <= edges.pos[k - 1]) edges.pos[k] = edges.pos[k - 1] + 0.01;
}

/* ------------------------------------------------------------------------------ ITF */

/** Decodifica um grupo de 5 larguras: as 2 maiores são "largas". Retorna -1 se não for confiável. */
function decodeDigit(w0: number, w1: number, w2: number, w3: number, w4: number): number {
  const w = [w0, w1, w2, w3, w4];
  let a = 0;
  for (let i = 1; i < 5; i++) if (w[i] > w[a]) a = i;
  let b = a === 0 ? 1 : 0;
  for (let i = 0; i < 5; i++) if (i !== a && w[i] > w[b]) b = i;
  let narrowMax = 0;
  for (let i = 0; i < 5; i++) if (i !== a && i !== b && w[i] > narrowMax) narrowMax = w[i];
  const wideMin = Math.min(w[a], w[b]);
  if (wideMin < narrowMax * 1.3) return -1;
  const d = DIGIT_BY_WIDE_MASK[(1 << a) | (1 << b)];
  return d === undefined ? -1 : d;
}

/**
 * Tenta decodificar um ITF começando na barra de índice `k` da sequência de larguras `r`.
 * `r[i]` é barra preta quando (i - k) é par.
 */
function decodeItfAt(r: Float32Array, runs: number, k: number): string | null {
  if (k + 4 > runs) return null;
  let u = (r[k] + r[k + 1] + r[k + 2] + r[k + 3]) / 4;
  if (u < 0.9) return null;
  for (let q = 0; q < 4; q++) if (Math.abs(r[k + q] - u) > 0.45 * u) return null;
  // Margem branca antes do início. O padrão exige 10 módulos; aceitamos bem menos (molduras coladas
  // no código são comuns), mas o suficiente para descartar inícios falsos no meio dos dados,
  // onde o maior espaço mede ~3 módulos.
  if (k > 0 && r[k - 1] < 4 * u) return null;

  let pos = k + 4;
  let digits = "";
  while (digits.length < MAX_DIGITS) {
    // padrão de parada: barra larga, espaço estreito, barra estreita, depois área em branco
    if (digits.length >= MIN_DIGITS && pos + 3 <= runs) {
      const bar = r[pos];
      const sp = r[pos + 1];
      const bar2 = r[pos + 2];
      const gap = pos + 3 < runs ? r[pos + 3] : Infinity;
      if (
        bar > 1.55 * u &&
        bar < 4.4 * u &&
        Math.abs(sp - u) <= 0.6 * u &&
        Math.abs(bar2 - u) <= 0.6 * u &&
        gap >= 4.5 * u
      ) {
        return digits;
      }
    }
    if (pos + 10 > runs) return null;

    const first = decodeDigit(r[pos], r[pos + 2], r[pos + 4], r[pos + 6], r[pos + 8]);
    if (first < 0) return null;
    const second = decodeDigit(r[pos + 1], r[pos + 3], r[pos + 5], r[pos + 7], r[pos + 9]);
    if (second < 0) return null;
    digits += first + "" + second;

    // acompanha a variação da largura do módulo (perspectiva/curvatura)
    let narrow = 0;
    let cnt = 0;
    for (let q = 0; q < 10; q++) {
      const x = r[pos + q];
      if (x < 1.8 * u) {
        narrow += x;
        cnt++;
      }
    }
    if (cnt > 0) u = 0.7 * u + 0.3 * (narrow / cnt);
    pos += 10;
  }
  return null;
}

/** Procura um ITF em qualquer ponto da linha, nas duas direções. */
function decodeItfLine(count: number, pos: Float32Array, runsBuf: Float32Array, revBuf: Float32Array): string[] {
  const n = count;
  const found: string[] = [];
  if (n < 30) return found;
  const runs = n - 1;
  for (let i = 0; i < runs; i++) runsBuf[i] = pos[i + 1] - pos[i];

  // direção normal: barras pretas nos índices pares
  for (let k = 0; k + 4 < runs; k += 2) {
    const t = decodeItfAt(runsBuf, runs, k);
    if (t) found.push(t);
  }

  // direção invertida (código de cabeça para baixo): inverte a ordem das larguras
  for (let i = 0; i < runs; i++) revBuf[i] = runsBuf[runs - 1 - i];
  // em revBuf, o índice j é preto quando (runs - 1 - j) é par
  const blackParity = (runs - 1) % 2;
  for (let k = blackParity; k + 4 < runs; k += 2) {
    const t = decodeItfAt(revBuf, runs, k);
    if (t) found.push(t);
  }
  return found;
}

/* ---------------------------------------------------------------------------- varredura */

/** Média vertical de (2·radius+1) linhas: reduz o ruído do sensor sem afetar barras verticais. */
function blurVertical(gray: Uint8Array | Uint8ClampedArray, width: number, height: number, radius: number): Uint8Array {
  const out = new Uint8Array(width * height);
  const span = 2 * radius + 1;
  for (let y = 0; y < height; y++) {
    const rows: number[] = [];
    for (let k = -radius; k <= radius; k++) rows.push(Math.min(height - 1, Math.max(0, y + k)) * width);
    const o = y * width;
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let k = 0; k < span; k++) sum += gray[rows[k] + x];
      out[o + x] = (sum / span) | 0;
    }
  }
  return out;
}

export interface ScanOptions {
  /** só conta leituras para as quais isto retorna true (ex.: validar o dígito verificador) */
  accept?: (text: string) => boolean;
  /** raio da média vertical (linhas acima/abaixo). Padrão: 2 */
  smooth?: number;
  /** distância entre linhas de varredura, em pixels */
  rowStep?: number;
  /** ângulos (graus) das linhas de varredura */
  angles?: number[];
}

const DEFAULT_ANGLES = [0, 3, -3, 7, -7, 12, -12];

/**
 * Varre a imagem em linhas (horizontais e levemente inclinadas) procurando ITF.
 * Retorna os números lidos, do mais "votado" para o menos. Para no primeiro ângulo que ler algo.
 */
export function scanItf(gray0: Uint8Array | Uint8ClampedArray, width: number, height: number, opts: ScanOptions = {}): ItfHit[] {
  const gray = blurVertical(gray0, width, height, opts.smooth ?? 2);
  const accept = opts.accept ?? (() => true);
  const angles = opts.angles ?? DEFAULT_ANGLES;
  const rowStep = Math.max(2, opts.rowStep ?? Math.round(height / 200));

  const maxLen = Math.ceil(width * 1.05) + 8;
  const samples = new Float32Array(maxLen);
  const lo = new Float32Array(Math.ceil(maxLen / BLOCK) + 1);
  const hi = new Float32Array(Math.ceil(maxLen / BLOCK) + 1);
  const grad = new Float32Array(maxLen);
  const edges: Edges = { pos: new Float32Array(maxLen), raw: new Float32Array(maxLen), count: 0 };
  const runsBuf = new Float32Array(maxLen);
  const revBuf = new Float32Array(maxLen);

  for (const deg of angles) {
    const m = Math.tan((deg * Math.PI) / 180);
    const votes = new Map<string, number>();

    const y0Min = m > 0 ? -m * (width - 1) : 0;
    const y0Max = m < 0 ? height - 1 - m * (width - 1) : height - 1;

    for (let y0 = y0Min; y0 <= y0Max; y0 += rowStep) {
      // trecho de x em que a linha fica dentro da imagem
      let xs = 0;
      let xe = width - 1;
      if (m > 0) {
        xs = Math.max(xs, Math.ceil((0 - y0) / m));
        xe = Math.min(xe, Math.floor((height - 2 - y0) / m));
      } else if (m < 0) {
        xs = Math.max(xs, Math.ceil((height - 2 - y0) / m));
        xe = Math.min(xe, Math.floor((0 - y0) / m));
      }
      const n = xe - xs + 1;
      if (n < 240) continue;

      for (let i = 0; i < n; i++) {
        const x = xs + i;
        const y = y0 + m * x;
        const iy = y | 0;
        const fy = y - iy;
        const p = iy * width + x;
        samples[i] = fy === 0 ? gray[p] : gray[p] * (1 - fy) + gray[p + width] * fy;
      }

      findEdges(samples, n, edges, lo, hi, grad);
      // primeiro com as bordas refinadas (imagens nítidas, módulos de ~1,5 px); se nada passar na
      // validação, com os picos de gradiente puros (imagens muito desfocadas)
      let ok = false;
      for (const set of [edges.pos, edges.raw]) {
        for (const text of decodeItfLine(edges.count, set, runsBuf, revBuf)) {
          if (!accept(text)) continue;
          votes.set(text, (votes.get(text) ?? 0) + 1);
          ok = true;
        }
        if (ok) break;
      }
    }

    if (votes.size > 0) {
      return [...votes.entries()].map(([text, v]) => ({ text, votes: v })).sort((a, b) => b.votes - a.votes);
    }
  }
  return [];
}
