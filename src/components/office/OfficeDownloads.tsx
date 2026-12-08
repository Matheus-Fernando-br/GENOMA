"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { PLATFORM_LABEL, detectPlatform, type Platform } from "@/lib/platform";
import { ARTCRAFT_APPS_URL, officeApps, officeSource, sizeLabel, windowsUrl, type OfficeApp } from "@/tools/office";

const windowsIcon = (
  <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
    <path d="M3 5.5 10.5 4.5v6.8H3zM11.6 4.4 21 3v8.3h-9.4zM3 12.5h7.5v6.8L3 18.3zM11.6 12.5H21V21l-9.4-1.3z" />
  </svg>
);

const downloadIcon = (
  <svg viewBox="0 0 20 20" fill="currentColor" className="size-4" aria-hidden>
    <path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.69L6.28 8.47a.75.75 0 0 0-1.06 1.06l4.25 4.25a.75.75 0 0 0 1.06 0l4.25-4.25a.75.75 0 1 0-1.06-1.06l-2.97 2.97z" />
    <path d="M3.5 13.75a.75.75 0 0 0-1.5 0v1.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-1.5a.75.75 0 0 0-1.5 0v1.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25z" />
  </svg>
);

function AppCard({ app, platform }: { app: OfficeApp; platform: Platform }) {
  const onWindows = platform === "windows";
  const source = officeSource();

  return (
    <article className="flex flex-col rounded-2xl border border-neutral-200 bg-white p-6" data-app={app.id}>
      <header className="flex items-center gap-4">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-genoma-50">
          <Image src={app.icon} alt="" width={64} height={64} className="size-9" />
        </span>
        <div className="min-w-0">
          <h2 className="text-xl font-semibold text-neutral-900">{app.kind}</h2>
          <p className="text-sm text-neutral-500">
            <span className="whitespace-nowrap">{app.name}</span> · <span className="whitespace-nowrap">versão {app.version}</span>
          </p>
        </div>
      </header>
      <span className="mt-3 self-start rounded-full border border-neutral-200 px-2.5 py-0.5 text-xs font-medium text-neutral-500">
        Em desenvolvimento
      </span>

      <p className="mt-3 text-sm text-neutral-700">{app.summary}</p>
      <ul className="mt-3 space-y-1.5 text-sm text-neutral-600">
        {app.features.map((f) => (
          <li key={f} className="flex gap-2">
            <svg viewBox="0 0 20 20" className="mt-0.5 size-4 shrink-0 text-genoma-500" fill="currentColor" aria-hidden>
              <path d="M16.7 5.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0L3.3 9.7a1 1 0 1 1 1.4-1.4l3.8 3.8 6.8-6.8a1 1 0 0 1 1.4 0z" />
            </svg>
            {f}
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-6">
        {/* aviso escrito ANTES do botão, como combinado */}
        <p
          className="mb-3 flex items-start gap-2 rounded-lg bg-genoma-50 px-3 py-2 text-sm font-medium text-genoma-900"
          data-testid="aviso-windows"
        >
          <span className="mt-0.5 text-genoma-700">{windowsIcon}</span>
          <span>Disponível por enquanto somente para Windows (64 bits).</span>
        </p>

        {onWindows ? (
          <>
            <a
              href={windowsUrl(app, source)}
              download={app.file}
              className="btn-hover flex items-center justify-center gap-2 rounded-lg bg-genoma-500 px-4 py-3 text-sm font-bold text-white hover:bg-genoma-600 focus-visible:ring-4 focus-visible:ring-genoma-500/30 focus-visible:outline-none"
              data-testid="baixar"
            >
              {downloadIcon}
              Baixar para Windows
              <span className="font-medium text-white/80">· {sizeLabel(app.bytes)}</span>
            </a>
            <p className="mt-2 text-center text-xs text-neutral-500">
              Mac ou Linux?{" "}
              <a
                href={app.siteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-genoma-700 underline underline-offset-2"
                data-testid="outro-sistema"
              >
                Baixe no site da ArtCraft
              </a>
            </p>
          </>
        ) : (
          <>
            <p className="mb-3 rounded-lg bg-laranja-50 px-3 py-2 text-sm text-laranja-700" role="status" data-testid="aviso-outro">
              Você está usando <strong>{PLATFORM_LABEL[platform]}</strong>. O instalador de Windows não funciona nele: baixe a
              versão certa no site da ArtCraft.
            </p>
            <a
              href={app.siteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-hover flex items-center justify-center gap-2 rounded-lg bg-laranja-500 px-4 py-3 text-sm font-bold text-white hover:bg-laranja-600 focus-visible:ring-4 focus-visible:ring-laranja-500/30 focus-visible:outline-none"
              data-testid="baixar-site"
            >
              Baixar no site da ArtCraft
              <svg viewBox="0 0 20 20" fill="currentColor" className="size-4" aria-hidden>
                <path d="M11 3a1 1 0 1 0 0 2h2.59l-6.3 6.3a1 1 0 1 0 1.42 1.4L15 6.42V9a1 1 0 1 0 2 0V4a1 1 0 0 0-1-1z" />
                <path d="M5 5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-3a1 1 0 1 0-2 0v3H5V7h3a1 1 0 0 0 0-2z" />
              </svg>
            </a>
          </>
        )}

        <details className="mt-4 text-xs text-neutral-500">
          <summary className="cursor-pointer font-medium hover:text-genoma-700">Verificar o arquivo e a licença</summary>
          <p className="mt-2 break-all">
            SHA256 do {app.file}:
            <br />
            <code className="font-mono text-[11px] text-neutral-700">{app.sha256}</code>
          </p>
          <p className="mt-2">
            Software livre (MIT ou Apache-2.0).{" "}
            <a className="font-semibold text-genoma-700 underline underline-offset-2" href={`/office/licencas/${app.id}/LICENSE-MIT`}>
              Licença
            </a>{" "}
            ·{" "}
            <a className="font-semibold text-genoma-700 underline underline-offset-2" href={app.sourceUrl} target="_blank" rel="noopener noreferrer">
              Código-fonte
            </a>
          </p>
        </details>
      </div>
    </article>
  );
}

export default function OfficeDownloads() {
  // Antes de saber o sistema (e sem JavaScript), mostra a versão de Windows: é a usada na escola.
  const [platform, setPlatform] = useState<Platform>("windows");

  useEffect(() => {
    const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
    setPlatform(detectPlatform(nav.userAgent, nav.userAgentData?.platform ?? nav.platform));
  }, []);

  return (
    <>
      <div className="grid gap-5 md:grid-cols-3">
        {officeApps.map((a) => (
          <AppCard key={a.id} app={a} platform={platform} />
        ))}
      </div>

      <div className="mt-8 grid gap-4 text-sm text-neutral-600 md:grid-cols-2">
        <p className="rounded-xl border border-neutral-200 bg-white p-4">
          <strong className="text-neutral-800">Como instalar:</strong> depois de baixar, abra o arquivo <code>.msi</code> e siga
          o assistente. Cada programa é instalado separadamente e abre os arquivos do Word, Excel e PowerPoint.
        </p>
        <p className="rounded-xl border border-neutral-200 bg-white p-4">
          <strong className="text-neutral-800">Atenção:</strong> são programas novos, ainda em desenvolvimento (versão 0.20).
          Teste com calma antes de instalar em todos os computadores e mantenha cópia dos arquivos importantes. Criados pela{" "}
          <a className="font-semibold text-genoma-700 underline underline-offset-2" href={ARTCRAFT_APPS_URL} target="_blank" rel="noopener noreferrer">
            ArtCraft
          </a>
          .
        </p>
      </div>
    </>
  );
}
