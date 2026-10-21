import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

export default function SiteHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b-[3px] border-laranja-500 bg-white/95 backdrop-blur print:hidden">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:h-[72px] sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-3" aria-label="Colégio Genoma Timóteo — início">
          <Image
            src="/brand/logo-header.png"
            alt="Genoma Sistema de Ensino"
            width={557}
            height={120}
            priority
            className="h-7 w-auto sm:h-11"
          />
          <span className="hidden border-l border-genoma-100 pl-3 text-sm leading-tight font-semibold text-genoma-700 md:block">
            Colégio Genoma
            <br />
            <span className="font-medium text-laranja-600">Timóteo</span>
          </span>
        </Link>
        {children}
      </div>
    </header>
  );
}
