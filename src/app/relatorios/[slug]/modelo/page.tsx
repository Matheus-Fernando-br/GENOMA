import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ReportWorkspace from "@/components/workspace/ReportWorkspace";
import { getReport, reports } from "@/reports/registry";

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return reports.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const report = getReport((await params).slug);
  return report ? { title: `${report.title} (em branco)` } : {};
}

/** Modelo sem preenchimento, para impressão e preenchimento à mão. */
export default async function BlankModelPage({ params }: Params) {
  const { slug } = await params;
  if (!getReport(slug)) notFound();
  return <ReportWorkspace slug={slug} blank />;
}
