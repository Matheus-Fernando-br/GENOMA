import type { Metadata } from "next";
import ProfessorApp from "@/components/frequencia/ProfessorApp";

export const metadata: Metadata = { title: "Lançar frequência" };

export default function ProfessorPage() {
  return <ProfessorApp />;
}
