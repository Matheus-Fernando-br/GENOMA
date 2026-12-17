import Image from "next/image";
import type { ReactNode } from "react";
import AuthorCredit from "@/components/AuthorCredit";
import ReportCard from "@/components/ReportCard";
import SiteHeader from "@/components/SiteHeader";
import { reports } from "@/reports/registry";
import { tools } from "@/tools/registry";

function Section({ id, title, hint, children }: { id: string; title: string; hint: string; children: ReactNode }) {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-12 sm:px-6" aria-labelledby={id}>
      <div className="mb-5 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-neutral-200 pb-3">
        <h2 id={id} className="text-xl font-semibold text-neutral-900">
          {title}
        </h2>
        <p className="text-sm text-neutral-500">{hint}</p>
      </div>
      {children}
    </section>
  );
}

export default function Home() {
  const relatorios = reports;

  return (
    <>
      <SiteHeader />
      <main className="pb-20">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 pt-14 sm:flex-row sm:items-center sm:gap-8 sm:px-6 sm:pt-20">
          <Image
            src="/brand/icone-genoma.png"
            alt=""
            width={512}
            height={383}
            priority
            className="h-20 w-auto rounded-2xl sm:h-24"
          />
          <div>
            <p className="mb-2 text-xs font-semibold tracking-[0.18em] text-laranja-600 uppercase">
              Rede Genoma · Sistema de Ensino
            </p>
            <h1 className="text-4xl font-semibold tracking-tight text-genoma-900 sm:text-5xl">Colégio Genoma Timóteo</h1>
            <p className="mt-3 max-w-xl text-base text-neutral-600">
              Documentos e relatórios institucionais: escolha um modelo, preencha e gere o arquivo pronto no padrão da Rede
              Genoma.
            </p>
          </div>
        </div>

        <Section id="frequencia" title="Frequência" hint="Lançamento pelos professores e acompanhamento da coordenação">
          <ReportCard
            layout="wide"
            title="Frequência dos Alunos"
            description="Professores lançam a frequência por turma e dia. A coordenação acompanha quem já lançou, vê o que cada professor marcou, pode lançar no lugar dele (com motivo) e gera relatórios diários e semanais em PDF."
            image="/frequencia.svg"
            imageAlt="Ícone de lista de chamada"
            href="/frequencia"
            badge="Login"
            action="Entrar"
          />
        </Section>

        <Section id="modelos" title="Modelos de relatório" hint="Selecione o formulário que deseja preencher">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {relatorios.map((r) => (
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
        </Section>

        <Section id="ferramentas" title="Ferramentas" hint="Recursos de apoio para o dia a dia da secretaria">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
        </Section>
      </main>
      <footer className="flex flex-col items-center gap-3 border-t border-neutral-200 py-6 text-center text-xs text-neutral-500">
        <span>Rede Genoma Sistema de Ensino · Documento interno de gestão</span>
        <AuthorCredit className="items-center sm:hidden" />
      </footer>
    </>
  );
}
