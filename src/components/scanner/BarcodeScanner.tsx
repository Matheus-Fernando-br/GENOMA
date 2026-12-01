"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { formatLinhaDigitavel, isBoletoBancario, linhaDigitavel, valorBoleto } from "@/lib/boleto";
import { createBarcodeReader, readBarcodeFromFile, type BarcodeReader, type Reading } from "@/lib/read-barcode";

type Status = "starting" | "scanning" | "found" | "error";

interface Found {
  text: string;
  format: string;
}

/** Largura máxima do quadro analisado (câmeras 4K seriam lentas sem ganho real). */
const MAX_FRAME_WIDTH = 1920;
const DEVICE_KEY = "genoma:camera";

/** Quantas leituras idênticas seguidas cada tipo de resultado exige antes de ser aceito. */
function confirmationsNeeded(r: Reading): number {
  if (r.format === "Boleto (ITF)") return r.verified ? 1 : r.votes >= 3 ? 2 : 3; // DV conferido vale por si só
  return r.verified ? 2 : 3;
}

function errorMessage(err: unknown): string {
  const name = err instanceof DOMException ? err.name : "";
  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return "O acesso à câmera foi bloqueado. Clique no ícone de cadeado/câmera na barra de endereço, permita o uso da câmera e tente novamente.";
    case "NotFoundError":
    case "OverconstrainedError":
      return "Nenhuma câmera foi encontrada. Conecte a webcam e tente novamente.";
    case "NotReadableError":
    case "AbortError":
      return "Não foi possível abrir a câmera — ela pode estar sendo usada por outro programa (Zoom, Meet, Teams…). Feche-o e tente novamente.";
    default:
      return "Não foi possível iniciar a câmera. Verifique a webcam e tente novamente.";
  }
}

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 1040;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
    osc.onended = () => void ctx.close();
  } catch {
    /* sem áudio: segue sem o aviso sonoro */
  }
  try {
    navigator.vibrate?.(80);
  } catch {
    /* ignore */
  }
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback para contextos sem a Clipboard API.
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }
}

function ModeCard({
  active,
  onClick,
  title,
  description,
  icon,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`btn-hover group flex items-center gap-3 rounded-2xl border-2 p-4 text-left transition focus-visible:ring-4 focus-visible:ring-genoma-500/25 focus-visible:outline-none ${
        active
          ? "border-genoma-500 bg-genoma-50 shadow-md shadow-genoma-900/10"
          : "border-transparent bg-white shadow-sm hover:border-genoma-500/50 hover:bg-genoma-50/50"
      }`}
    >
      <span
        className={`flex size-12 shrink-0 items-center justify-center rounded-xl transition ${
          active ? "bg-genoma-500 text-white" : "bg-genoma-50 text-genoma-600 group-hover:bg-genoma-500 group-hover:text-white"
        }`}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-genoma-900">{title}</span>
        <span className="block text-sm text-neutral-600">{description}</span>
      </span>
      <span
        className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
          active ? "border-genoma-500 bg-genoma-500 text-white" : "border-neutral-300 group-hover:border-genoma-500"
        }`}
        aria-hidden
      >
        {active && (
          <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="3.5">
            <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
    </button>
  );
}

export default function BarcodeScanner() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const readerRef = useRef<BarcodeReader | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>("starting");
  const [error, setError] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [copied, setCopied] = useState<"code" | "linha" | "fail" | null>(null);
  const [mode, setMode] = useState<"camera" | "foto">("camera");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoMsg, setPhotoMsg] = useState("");
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState<string>("");
  /** Incrementado a cada "Escanear novamente" para reiniciar a câmera. */
  const [session, setSession] = useState(0);

  useEffect(() => {
    try {
      setDeviceId(localStorage.getItem(DEVICE_KEY) ?? "");
    } catch {
      /* ignore */
    }
  }, []);

  // libera a memória da foto anterior ao trocar/limpar
  useEffect(
    () => () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    },
    [photoUrl],
  );

  useEffect(() => {
    if (found || mode !== "camera") return;
    let cancelled = false;
    let timer = 0;
    let stream: MediaStream | undefined;

    function release() {
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
    }

    async function start() {
      setStatus("starting");
      setError("");

      if (!navigator.mediaDevices?.getUserMedia) {
        setError(
          "Este navegador não permite acessar a câmera nesta página. Use o Chrome, Edge ou Safari atualizado em uma conexão segura (https).",
        );
        setStatus("error");
        return;
      }

      try {
        const video: MediaTrackConstraints = {
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: "environment" } }),
        };
        stream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
        const el = videoRef.current;
        if (cancelled || !el) {
          release();
          return;
        }
        el.srcObject = stream;
        await el.play().catch(() => {});
        if (cancelled) {
          release();
          return;
        }

        // Foco contínuo: ajuda a ler com a folha perto da webcam (só se a câmera suportar).
        const track = stream.getVideoTracks()[0];
        const caps = track?.getCapabilities?.() as (MediaTrackCapabilities & { focusMode?: string[] }) | undefined;
        if (track && caps?.focusMode?.includes("continuous")) {
          track.applyConstraints({ advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet] }).catch(() => {});
        }

        setStatus("scanning");
        void navigator.mediaDevices.enumerateDevices().then((all) => {
          if (!cancelled) setDevices(all.filter((d) => d.kind === "videoinput" && d.deviceId));
        });

        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        const reader = readerRef.current ?? (readerRef.current = createBarcodeReader());
        let last = "";
        let count = 0;
        let misses = 0;

        const tick = () => {
          if (cancelled) return;
          if (ctx && el.readyState >= 2 && el.videoWidth > 0) {
            const k = Math.min(1, MAX_FRAME_WIDTH / el.videoWidth);
            canvas.width = Math.round(el.videoWidth * k);
            canvas.height = Math.round(el.videoHeight * k);
            ctx.drawImage(el, 0, 0, canvas.width, canvas.height);

            const r = reader.read(canvas);
            if (r) {
              misses = 0;
              if (r.text === last) count += 1;
              else {
                last = r.text;
                count = 1;
              }
              if (count >= confirmationsNeeded(r)) {
                release();
                beep();
                setFound({ text: r.text, format: r.format });
                return;
              }
            } else if (++misses > 8) {
              last = "";
              count = 0;
            }
          }
          timer = window.setTimeout(tick, 40);
        };
        tick();
      } catch (err) {
        release();
        if (cancelled) return;
        // Se a câmera salva não existe mais, volta para a padrão.
        if (deviceId && err instanceof DOMException && err.name === "OverconstrainedError") {
          try {
            localStorage.removeItem(DEVICE_KEY);
          } catch {
            /* ignore */
          }
          setDeviceId("");
          return;
        }
        setError(errorMessage(err));
        setStatus("error");
      }
    }

    void start();
    return () => {
      cancelled = true;
      release();
    };
  }, [found, mode, session, deviceId]);

  /** Limpa resultado e foto; na webcam, reinicia a leitura. */
  const rescan = useCallback(() => {
    setFound(null);
    setCopied(null);
    setPhotoMsg("");
    setPhotoUrl(null);
    setReading(false);
    setSession((n) => n + 1);
  }, []);

  const chooseMode = useCallback(
    (next: "camera" | "foto") => {
      if (next === mode) return;
      rescan();
      setMode(next);
    },
    [mode, rescan],
  );

  const copy = useCallback(async (text: string, which: "code" | "linha") => {
    const ok = await copyText(text);
    setCopied(ok ? which : "fail");
    window.setTimeout(() => setCopied(null), 2500);
  }, []);

  const onPhoto = useCallback(async (file: File | undefined) => {
    if (!file) return;
    setFound(null);
    setCopied(null);
    if (!file.type.startsWith("image/")) {
      setPhotoMsg("Esse arquivo não é uma imagem. Use um arquivo JPG, PNG ou WEBP.");
      return;
    }
    setPhotoMsg("");
    setPhotoUrl(URL.createObjectURL(file));
    setReading(true);
    try {
      const reader = readerRef.current ?? (readerRef.current = createBarcodeReader());
      const r = await readBarcodeFromFile(file, reader);
      if (r) {
        beep();
        setFound({ text: r.text, format: r.format });
      } else {
        setPhotoMsg(
          "Não encontramos um código de barras legível nessa imagem. Tente uma foto mais próxima e nítida, com o código inteiro visível e sem reflexos.",
        );
      }
    } catch {
      setPhotoMsg("Não foi possível abrir essa imagem. Use um arquivo JPG, PNG ou WEBP.");
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }, []);

  const changeDevice = (id: string) => {
    setDeviceId(id);
    try {
      localStorage.setItem(DEVICE_KEY, id);
    } catch {
      /* ignore */
    }
  };

  const canRescan = Boolean(found || photoUrl || (mode === "camera" && status === "error"));
  const onlyDigits = found ? /^\d+$/.test(found.text) : false;
  const boleto = found && isBoletoBancario(found.text) ? found.text : null;
  const linha = boleto ? linhaDigitavel(boleto) : null;
  const valor = boleto ? valorBoleto(boleto) : 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      {/* -------------------------------------------------- opções + área de leitura */}
      <div className="flex flex-col gap-4 self-start">
        <div role="radiogroup" aria-label="Como ler o código" className="grid gap-3 sm:grid-cols-2">
          <ModeCard
            active={mode === "camera"}
            onClick={() => chooseMode("camera")}
            title="Usar a webcam"
            description="Aproxime a folha da câmera"
            icon={
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.2a1 1 0 0 0 .8-.4l.9-1.2A1 1 0 0 1 10.2 4h3.6a1 1 0 0 1 .8.4l.9 1.2a1 1 0 0 0 .8.4h1.2A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5z" strokeLinejoin="round" />
                <circle cx="12" cy="12.5" r="3.3" />
              </svg>
            }
          />
          <ModeCard
            active={mode === "foto"}
            onClick={() => chooseMode("foto")}
            title="Enviar uma foto"
            description="Use uma imagem do boleto"
            icon={
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
                <circle cx="9" cy="10" r="1.6" />
                <path d="M4 17l4.6-4.4a1.5 1.5 0 0 1 2 0L14 16l2-2a1.5 1.5 0 0 1 2 0l2 2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            }
          />
        </div>

        {mode === "camera" ? (
          <section className="overflow-hidden rounded-2xl bg-genoma-900 shadow-lg ring-1 ring-black/10" aria-label="Câmera">
            <div className="relative aspect-[4/3] w-full bg-black sm:aspect-video">
              <video
                ref={videoRef}
                className={`absolute inset-0 size-full object-cover ${found ? "invisible" : ""}`}
                muted
                playsInline
                autoPlay
                aria-label="Imagem da webcam"
              />

              {status === "scanning" && !found && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
                  <div className="relative h-[34%] w-[82%] rounded-xl border-2 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
                    <span className="absolute -top-0.5 -left-0.5 size-6 rounded-tl-xl border-t-4 border-l-4 border-laranja-500" />
                    <span className="absolute -top-0.5 -right-0.5 size-6 rounded-tr-xl border-t-4 border-r-4 border-laranja-500" />
                    <span className="absolute -bottom-0.5 -left-0.5 size-6 rounded-bl-xl border-b-4 border-l-4 border-laranja-500" />
                    <span className="absolute -right-0.5 -bottom-0.5 size-6 rounded-br-xl border-r-4 border-b-4 border-laranja-500" />
                    <span className="scan-line absolute inset-x-3 top-1/2 h-0.5 bg-laranja-500 shadow-[0_0_8px_2px_rgba(245,129,31,0.7)]" />
                  </div>
                </div>
              )}

              {status === "starting" && !found && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-genoma-900 text-white">
                  <span className="size-8 animate-spin rounded-full border-4 border-white/30 border-t-laranja-500" aria-hidden />
                  <p className="text-sm font-medium">Abrindo a câmera… permita o acesso quando o navegador pedir.</p>
                </div>
              )}

              {status === "error" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-genoma-900 p-6 text-center text-white">
                  <svg viewBox="0 0 24 24" className="size-10 text-laranja-500" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                    <path d="M3 3l18 18M10.6 6H14l1.2 2H18a2 2 0 0 1 2 2v6.4M6 6.2A2 2 0 0 0 4 8v9a2 2 0 0 0 2 2h11" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <p className="max-w-md text-sm leading-relaxed" role="alert">
                    {error}
                  </p>
                  <button
                    type="button"
                    onClick={rescan}
                    className="btn-hover rounded-lg bg-laranja-500 px-4 py-2 text-sm font-bold text-white transition hover:bg-laranja-600"
                  >
                    Tentar novamente
                  </button>
                </div>
              )}

              {found && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-genoma-500 text-white">
                  <span className="flex size-16 items-center justify-center rounded-full bg-white text-genoma-500">
                    <svg viewBox="0 0 24 24" className="size-9" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden>
                      <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <p className="text-lg font-bold">Código lido!</p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm text-white/85">
              <span className="flex items-center gap-2">
                <span
                  className={`size-2.5 rounded-full ${
                    status === "scanning" ? "animate-pulse bg-laranja-500" : found ? "bg-white" : "bg-white/40"
                  }`}
                  aria-hidden
                />
                {found ? "Leitura concluída" : status === "scanning" ? "Procurando código de barras…" : status === "starting" ? "Iniciando…" : "Câmera indisponível"}
              </span>
              {devices.length > 1 && !found && (
                <label className="flex items-center gap-2">
                  <span className="sr-only">Câmera</span>
                  <select
                    value={deviceId || devices[0]?.deviceId}
                    onChange={(e) => changeDevice(e.target.value)}
                    className="max-w-[16rem] truncate rounded-lg border border-white/20 bg-genoma-700 px-2 py-1.5 text-sm text-white outline-none focus:ring-2 focus:ring-laranja-500"
                  >
                    {devices.map((d, i) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label || `Câmera ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </section>
        ) : (
          <section
            className="overflow-hidden rounded-2xl bg-genoma-900 shadow-lg ring-1 ring-black/10"
            aria-label="Foto do boleto"
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              void onPhoto(e.dataTransfer.files?.[0]);
            }}
          >
            <input
              ref={fileRef}
              id="foto-codigo"
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => void onPhoto(e.target.files?.[0])}
            />

            {photoUrl ? (
              <div className="relative bg-black" data-testid="foto-enviada">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl} alt="Foto do boleto enviada" className="mx-auto max-h-[600px] w-full object-contain" />
                {reading && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-genoma-900/75 text-white">
                    <span className="size-8 animate-spin rounded-full border-4 border-white/30 border-t-laranja-500" aria-hidden />
                    <p className="text-sm font-medium">Lendo a imagem…</p>
                  </div>
                )}
                {found && (
                  <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-genoma-500 px-3 py-1.5 text-sm font-bold text-white shadow-lg">
                    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden>
                      <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    Código lido!
                  </span>
                )}
              </div>
            ) : (
              <label
                htmlFor="foto-codigo"
                className={`m-3 flex min-h-[18rem] cursor-pointer flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed p-6 text-center text-white transition hover:border-laranja-500 hover:bg-white/5 sm:min-h-[22rem] ${
                  dragging ? "border-laranja-500 bg-white/10" : "border-white/30"
                }`}
              >
                <span className="flex size-16 items-center justify-center rounded-2xl bg-white/10 text-laranja-500 ring-1 ring-white/20">
                  <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                    <path d="M12 16V5m0 0L8 9m4-4l4 4M5 15.5V18a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 18v-2.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span>
                  <span className="block text-lg font-bold">Clique para escolher a foto do boleto</span>
                  <span className="mt-1 block text-sm text-white/70">ou arraste a imagem até aqui</span>
                </span>
                <span className="flex gap-2 text-xs font-semibold text-white/80">
                  {["JPG", "PNG", "WEBP"].map((t) => (
                    <span key={t} className="rounded-full bg-white/10 px-2.5 py-1">
                      {t}
                    </span>
                  ))}
                </span>
              </label>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm text-white/85">
              <span className="flex items-center gap-2">
                <span className={`size-2.5 rounded-full ${reading ? "animate-pulse bg-laranja-500" : found ? "bg-white" : "bg-white/40"}`} aria-hidden />
                {reading ? "Lendo a imagem…" : found ? "Leitura concluída" : photoUrl ? "Código não encontrado" : "Aguardando a foto"}
              </span>
              {photoUrl && !reading && (
                <label
                  htmlFor="foto-codigo"
                  className="btn-hover cursor-pointer rounded-lg bg-white/10 px-3 py-1.5 font-semibold text-white transition hover:bg-white/20"
                >
                  Trocar foto
                </label>
              )}
            </div>
            {photoMsg && (
              <p className="border-t border-red-300/40 bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">
                {photoMsg}
              </p>
            )}
          </section>
        )}
      </div>

      {/* ----------------------------------------------------------- resultado */}
      <section className="flex flex-col gap-4">
        <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold tracking-wide text-genoma-700 uppercase">Número do código</h2>

          {found ? (
            <>
              <p
                className="mt-3 rounded-xl bg-genoma-50 px-4 py-4 font-mono text-2xl font-bold tracking-wider break-all text-genoma-900 select-all sm:text-3xl"
                data-testid="resultado"
              >
                {found.text}
              </p>
              <p className="mt-2 text-xs text-neutral-500">
                Tipo: <strong className="text-neutral-700">{found.format}</strong>
                {onlyDigits && <> · {found.text.length} dígitos</>}
              </p>
            </>
          ) : (
            <p className="mt-3 rounded-xl border-2 border-dashed border-neutral-200 px-4 py-6 text-center text-sm text-neutral-500">
              {mode === "foto" ? "O número aparecerá aqui assim que a foto for lida." : "O número aparecerá aqui assim que o código for lido."}
            </p>
          )}

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => found && copy(found.text, "code")}
              disabled={!found}
              className="btn-hover inline-flex items-center justify-center gap-2 rounded-lg bg-genoma-500 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-genoma-600 focus-visible:ring-4 focus-visible:ring-genoma-500/30 focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-400 disabled:shadow-none"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="size-4" aria-hidden>
                <path d="M7 3.5A1.5 1.5 0 0 1 8.5 2h3.879a1.5 1.5 0 0 1 1.06.44l3.122 3.12A1.5 1.5 0 0 1 17 6.622V12.5a1.5 1.5 0 0 1-1.5 1.5h-1v-3.379a3 3 0 0 0-.879-2.121L10.5 5.379A3 3 0 0 0 8.379 4.5H7v-1Z" />
                <path d="M4.5 6A1.5 1.5 0 0 0 3 7.5v9A1.5 1.5 0 0 0 4.5 18h7a1.5 1.5 0 0 0 1.5-1.5v-5.879a1.5 1.5 0 0 0-.44-1.06L9.44 6.44A1.5 1.5 0 0 0 8.378 6H4.5Z" />
              </svg>
              {copied === "code" ? "Copiado!" : copied === "fail" ? "Não foi possível copiar" : "Copiar número"}
            </button>
            <button
              type="button"
              onClick={rescan}
              disabled={!canRescan}
              className="btn-hover inline-flex items-center justify-center gap-2 rounded-lg bg-laranja-500 px-4 py-3 text-sm font-bold text-white shadow-sm shadow-laranja-700/30 transition hover:bg-laranja-600 focus-visible:ring-4 focus-visible:ring-laranja-500/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-400 disabled:shadow-none"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="size-4" aria-hidden>
                <path
                  fillRule="evenodd"
                  d="M15.312 11.424a5.5 5.5 0 0 1-9.201 2.466l-.312-.311h2.433a.75.75 0 0 0 0-1.5H3.989a.75.75 0 0 0-.75.75v4.242a.75.75 0 0 0 1.5 0v-2.43l.31.31a7 7 0 0 0 11.712-3.138.75.75 0 0 0-1.449-.39Zm1.23-3.723a.75.75 0 0 0 .219-.53V2.929a.75.75 0 0 0-1.5 0V5.36l-.31-.31A7 7 0 0 0 3.239 8.188a.75.75 0 1 0 1.448.389A5.5 5.5 0 0 1 13.89 6.11l.311.31h-2.432a.75.75 0 0 0 0 1.5h4.243a.75.75 0 0 0 .53-.219Z"
                  clipRule="evenodd"
                />
              </svg>
              Escanear novamente
            </button>
          </div>
        </div>

        {linha && (
          <div className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm" data-testid="boleto">
            <h2 className="text-sm font-bold tracking-wide text-genoma-700 uppercase">Linha digitável do boleto</h2>
            <p className="mt-3 rounded-xl bg-genoma-50 px-4 py-3 font-mono text-base font-bold tracking-wide break-all text-genoma-900 select-all sm:text-lg" data-testid="linha">
              {formatLinhaDigitavel(linha)
                .split(" ")
                .map((group, i) => (
                  <Fragment key={i}>
                    {i > 0 && " "}
                    <span className="inline-block whitespace-nowrap">{group}</span>
                  </Fragment>
                ))}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-neutral-600">
                {valor > 0 ? (
                  <>
                    Valor:{" "}
                    <strong className="text-neutral-900">
                      {valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                    </strong>
                  </>
                ) : (
                  "Valor em aberto (definido no pagamento)"
                )}
              </p>
              <button
                type="button"
                onClick={() => copy(linha, "linha")}
                className="btn-hover rounded-lg border border-genoma-500 px-3 py-2 text-sm font-bold text-genoma-700 transition hover:bg-genoma-50 focus-visible:ring-4 focus-visible:ring-genoma-500/20 focus-visible:outline-none"
              >
                {copied === "linha" ? "Copiado!" : "Copiar linha digitável"}
              </button>
            </div>
            <p className="mt-2 text-xs text-neutral-500">É o número que se digita no app do banco para pagar. Copiado só com dígitos.</p>
          </div>
        )}

        <div className="rounded-2xl bg-laranja-50 p-5 text-sm leading-relaxed text-neutral-700 ring-1 ring-laranja-100">
          <h3 className="mb-2 font-bold text-laranja-700">Dicas para uma leitura rápida</h3>
          <ul className="list-disc space-y-1 pl-5">
            <li>Segure a folha de frente para a webcam, com o código de barras dentro da moldura.</li>
            <li>Mantenha de 15 a 30 cm de distância — webcams costumam não focar muito de perto.</li>
            <li>Boletos têm um código longo e de barras finas: aproxime até ele ocupar mais da metade da largura da imagem e mantenha parado por um instante.</li>
            <li>Evite reflexos e sombras sobre o código; deixe a folha reta e parada por um instante.</li>
            <li>A leitura é automática: ao reconhecer o código, a câmera para e o número aparece ao lado.</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
