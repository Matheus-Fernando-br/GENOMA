import Image from "next/image";
import ReportCard from "@/components/ReportCard";
import SiteHeader from "@/components/SiteHeader";
import { reports } from "@/reports/registry";
import { tools } from "@/tools/registry";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden bg-genoma-500 text-white">
          <div
            className="absolute inset-0 opacity-[0.08]"
            style={{
              backgroundImage: "radial-gradient(circle at 1px 1px, #fff 1.2px, transparent 0)",
              backgroundSize: "22px 22px",
            }}
            aria-hidden
          />
          <div className="relative mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 sm:px-6 sm:py-16 md:grid-cols-[1fr_auto]">
            <div>
              <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tracking-wider uppercase">
                <span className="size-2 rounded-full bg-laranja-500" aria-hidden />
                Rede Genoma · Sistema de Ensino
              </p>
              <h1 className="text-4xl leading-tight font-extrabold tracking-tight sm:text-5xl">
                Colégio Genoma Timóteo
              </h1>
              <p className="mt-4 max-w-xl text-base text-white/85 sm:text-lg">
                Central de formulários e relatórios institucionais. Escolha um modelo, preencha os dados e gere o
                documento pronto para imprimir ou salvar em PDF — no padrão oficial da Rede Genoma.
              </p>
            </div>
            <div className="hidden md:block">
              <div className="rotate-3 rounded-3xl bg-white/10 p-3 shadow-2xl ring-1 ring-white/20">
                <Image
                  src="/brand/icone-genoma.png"
                  alt=""
                  width={512}
                  height={383}
                  className="h-40 w-auto rounded-2xl"
                  priority
                />
              </div>
            </div>
          </div>
          <div className="h-2 bg-laranja-500" aria-hidden />
        </section>

        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14" aria-labelledby="modelos">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="modelos" className="text-2xl font-bold text-genoma-900">
                Modelos de relatório
              </h2>
              <p className="text-sm text-neutral-600">Selecione o formulário que deseja preencher.</p>
            </div>
            <span className="text-sm font-medium text-neutral-500">{reports.length} modelos disponíveis</span>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {reports.map((r) => (
              <ReportCard
                key={r.slug}
                title={r.title}
                description={r.description}
                image={r.image}
                imageAlt={r.imageAlt}
                href={`/relatorios/${r.slug}`}
                badge={r.badge}
              />
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6" aria-labelledby="ferramentas">
          <div className="mb-6">
            <h2 id="ferramentas" className="text-2xl font-bold text-genoma-900">
              Ferramentas
            </h2>
            <p className="text-sm text-neutral-600">Recursos de apoio para o dia a dia da secretaria.</p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {tools.map((t) => (
              <ReportCard
                key={t.href}
                title={t.title}
                description={t.description}
                image={t.image}
                imageAlt={t.imageAlt}
                href={t.href}
                badge={t.badge}
                action="Abrir ferramenta"
              />
            ))}
          </div>
        </section>
      </main>
      <footer className="border-t border-black/5 py-6 text-center text-xs text-neutral-500">
        Rede Genoma Sistema de Ensino · Documento interno de gestão
      </footer>
    </>
  );
}
