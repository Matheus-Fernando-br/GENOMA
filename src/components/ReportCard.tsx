import Image from "next/image";
import Link from "next/link";

export interface ReportCardProps {
  title: string;
  description: string;
  /** Foto ou ícone do relatório (caminho em /public ou URL configurada). */
  image: string;
  imageAlt?: string;
  href: string;
  /** Texto curto no canto do card, ex.: "2 páginas". */
  badge?: string;
  /** Texto do link no rodapé do card. */
  action?: string;
  /** "wide" ocupa a linha inteira, com o ícone ao lado do texto (destaque). */
  layout?: "card" | "wide";
}

const arrow = (
  <svg viewBox="0 0 20 20" fill="currentColor" className="size-4 transition group-hover:translate-x-1" aria-hidden>
    <path
      fillRule="evenodd"
      d="M3 10a.75.75 0 0 1 .75-.75h10.64l-3.22-3.22a.75.75 0 1 1 1.06-1.06l4.5 4.5a.75.75 0 0 1 0 1.06l-4.5 4.5a.75.75 0 1 1-1.06-1.06l3.22-3.22H3.75A.75.75 0 0 1 3 10Z"
      clipRule="evenodd"
    />
  </svg>
);

/** Card reutilizável da tela inicial: basta título, descrição e imagem. */
export default function ReportCard({
  title,
  description,
  image,
  imageAlt = "",
  href,
  badge,
  action = "Preencher relatório",
  layout = "card",
}: ReportCardProps) {
  const wide = layout === "wide";
  return (
    <Link
      href={href}
      className={`group flex rounded-2xl border border-neutral-200 bg-white transition duration-200 hover:-translate-y-0.5 hover:border-genoma-500/60 hover:shadow-[0_10px_30px_-14px_rgba(1,153,86,0.45)] focus-visible:ring-4 focus-visible:ring-genoma-500/25 focus-visible:outline-none ${
        wide ? "flex-col gap-5 p-6 sm:flex-row sm:items-center sm:gap-6 sm:p-7" : "flex-col gap-4 p-6"
      }`}
    >
      <span
        className={`flex shrink-0 items-center justify-center rounded-xl bg-genoma-50 transition group-hover:bg-genoma-100/70 ${
          wide ? "size-16 sm:size-20" : "size-12"
        }`}
      >
        <Image src={image} alt={imageAlt} width={80} height={80} className={wide ? "size-10 sm:size-12" : "size-7"} />
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg leading-snug font-semibold text-neutral-900">{title}</h3>
          {badge && (
            <span className="rounded-full border border-neutral-200 px-2 py-0.5 text-xs font-medium text-neutral-500">{badge}</span>
          )}
        </span>
        <p className="text-sm leading-relaxed text-neutral-600">{description}</p>
        {!wide && (
          <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-genoma-700">
            {action}
            {arrow}
          </span>
        )}
      </span>

      {wide && (
        <span className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-genoma-500 px-4 py-2.5 text-sm font-bold text-white transition group-hover:bg-genoma-600">
          {action}
          {arrow}
        </span>
      )}
    </Link>
  );
}
