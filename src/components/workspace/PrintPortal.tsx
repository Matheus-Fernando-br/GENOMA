"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Renderiza uma cópia do documento em tamanho real diretamente no <body>.
 * Na impressão, apenas este nó é exibido (ver globals.css).
 */
export default function PrintPortal({ children }: { children: ReactNode }) {
  const [node, setNode] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const el = document.createElement("div");
    el.id = "print-root";
    document.body.appendChild(el);
    setNode(el);
    return () => {
      el.remove();
    };
  }, []);

  return node ? createPortal(children, node) : null;
}
