import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import AuthorCredit from "./AuthorCredit";

export default function SiteHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-white/90 backdrop-blur print:hidden">
      {/* filete da marca */}
      <div className="flex h-[3px]" aria-hidden>
        <span className="flex-1 bg-genoma-500" />
        <span className="w-24 bg-laranja-500" />
      </div>
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-3" aria-label="Colégio Genoma Timóteo — início">
          <Image
            src="/brand/logo-header.png"
            alt="Genoma Sistema de Ensino"
            width={557}
            height={120}
            priority
            className="h-7 w-auto sm:h-9"
          />
          <span className="hidden border-l border-neutral-200 pl-3 text-sm leading-tight text-neutral-500 md:block">
            Colégio Genoma
            <br />
            <span className="font-medium text-neutral-800">Timóteo</span>
          </span>
        </Link>
        <div className="flex items-center gap-4">
          <AuthorCredit className="hidden sm:flex" />
          {children}
        </div>
      </div>
    </header>
  );
}
