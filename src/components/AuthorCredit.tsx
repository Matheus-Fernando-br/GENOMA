import { author } from "@/lib/author";

const iconeGithub = (
  <svg viewBox="0 0 24 24" className="size-[18px]" fill="currentColor" aria-hidden>
    <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.69 1.25 3.35.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.18 1.83 1.18 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
  </svg>
);
const iconeSite = (
  <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.6 2.8 4 5.8 4 9s-1.4 6.2-4 9c-2.6-2.8-4-5.8-4-9s1.4-6.2 4-9Z" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const link =
  "flex size-8 items-center justify-center rounded-md text-neutral-500 transition hover:bg-genoma-50 hover:text-genoma-700 focus-visible:ring-2 focus-visible:ring-genoma-500/40 focus-visible:outline-none";

/** "Feito por Matheus Fernando" com os ícones do GitHub e do portfólio logo abaixo. */
export default function AuthorCredit({ className = "" }: { className?: string }) {
  return (
    <div className={`flex flex-col items-end leading-tight ${className}`} data-testid="credito-autor">
      <span className="text-xs text-neutral-500">
        Feito por <strong className="font-semibold text-neutral-800">{author.nome}</strong>
      </span>
      <span className="mt-0.5 flex items-center gap-0.5">
        <a href={author.github} target="_blank" rel="noopener noreferrer" className={link} aria-label="GitHub de Matheus Fernando" title="GitHub">
          {iconeGithub}
        </a>
        {author.site && (
          <a href={author.site} target="_blank" rel="noopener noreferrer" className={link} aria-label="Portfólio de Matheus Fernando" title="Portfólio">
            {iconeSite}
          </a>
        )}
      </span>
    </div>
  );
}
