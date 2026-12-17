"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/lib/frequencia/api";
import Icone from "../icones";
import { Aviso, Botao, Card, Titulo, campo } from "../ui";

export default function Conta() {
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [repete, setRepete] = useState("");
  const [msg, setMsg] = useState<{ tipo: "erro" | "sucesso"; texto: string } | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function trocar(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (nova !== repete) return setMsg({ tipo: "erro", texto: "A confirmação não é igual à nova senha." });
    setSalvando(true);
    try {
      await api("/me/senha", { method: "POST", body: { atual, nova } });
      setMsg({ tipo: "sucesso", texto: "Senha alterada. Use a nova senha no próximo acesso." });
      setAtual("");
      setNova("");
      setRepete("");
    } catch (e2) {
      setMsg({ tipo: "erro", texto: e2 instanceof Error ? e2.message : "Não foi possível trocar a senha." });
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Card className="p-4 sm:p-5">
      <Titulo icone="chave">Senha da coordenação</Titulo>
      <p className="mt-1 text-sm text-neutral-600">Troque a senha inicial por uma só sua (mínimo de 8 caracteres). Ela dá acesso a todos os dados dos alunos.</p>
      <form onSubmit={trocar} className="mt-4 grid gap-3 sm:grid-cols-3">
        <input className={campo} type="password" value={atual} onChange={(e) => setAtual(e.target.value)} placeholder="Senha atual" autoComplete="current-password" required aria-label="Senha atual" />
        <input className={campo} type="password" value={nova} onChange={(e) => setNova(e.target.value)} placeholder="Nova senha" autoComplete="new-password" required minLength={8} aria-label="Nova senha" />
        <input className={campo} type="password" value={repete} onChange={(e) => setRepete(e.target.value)} placeholder="Repita a nova senha" autoComplete="new-password" required aria-label="Repita a nova senha" />
        <div className="sm:col-span-3">
          <Botao type="submit" disabled={salvando}>
            <Icone nome="chave" /> {salvando ? "Salvando…" : "Trocar senha"}
          </Botao>
        </div>
        {msg && <div className="sm:col-span-3"><Aviso tipo={msg.tipo}>{msg.texto}</Aviso></div>}
      </form>
    </Card>
  );
}
