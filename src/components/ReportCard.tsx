import Image from "next/image";
import Link from "next/link";

export interface ReportCardProps {
  title: string;
  description: string;
  /** Foto ou ícone do relatório (caminho em /public ou URL configurada). */
  image: string;
  imageAlt?: string;
  href: string;
  /** Texto curto exibido sobre a imagem, ex.: "2 páginas". */
  badge?: string;
  /** Texto do link no rodapé do card. */
  action?: string;
}

/** Card reutilizável da tela inicial: basta título, descrição e imagem. */
export default function ReportCard({ title, description, image, imageAlt = "", href, badge, action = "Preencher relatório" }: ReportCardProps) {
  return (
    <Link
      href={href}
      className="group flex flex-col overflow-hidden rounded-2xl border border-black/5 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-genoma-900/10 focus-visible:ring-4 focus-visible:ring-laranja-500/40 focus-visible:outline-none"
    >
      <div className="relative flex aspect-[16/9] items-center justify-center overflow-hidden bg-gradient-to-br from-genoma-50 via-white to-laranja-50">
        <div className="absolute -top-10 -right-10 size-40 rounded-full bg-laranja-500/10" aria-hidden />
        <div className="absolute -bottom-12 -left-8 size-36 rounded-full bg-genoma-500/10" aria-hidden />
        <Image
          src={image}
          alt={imageAlt}
          width={160}
          height={160}
          className="relative size-28 object-contain transition duration-300 group-hover:scale-105"
        />
        {badge && (
          <span className="absolute top-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-genoma-700 shadow-sm">
            {badge}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 border-t-4 border-genoma-500 p-5">
        <h3 className="text-lg leading-snug font-bold text-genoma-900">{title}</h3>
        <p className="flex-1 text-sm leading-relaxed text-neutral-600">{description}</p>
        <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-laranja-600">
          {action}
          <svg viewBox="0 0 20 20" fill="currentColor" className="size-4 transition group-hover:translate-x-1" aria-hidden>
            <path
              fillRule="evenodd"
              d="M3 10a.75.75 0 0 1 .75-.75h10.64l-3.22-3.22a.75.75 0 1 1 1.06-1.06l4.5 4.5a.75.75 0 0 1 0 1.06l-4.5 4.5a.75.75 0 1 1-1.06-1.06l3.22-3.22H3.75A.75.75 0 0 1 3 10Z"
              clipRule="evenodd"
            />
          </svg>
        </span>
      </div>
    </Link>
  );
}
