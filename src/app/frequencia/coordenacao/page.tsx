import type { Metadata } from "next";
import CoordenacaoApp from "@/components/frequencia/CoordenacaoApp";

export const metadata: Metadata = { title: "Coordenação — Frequência" };

export default function CoordenacaoPage() {
  return <CoordenacaoApp />;
}
