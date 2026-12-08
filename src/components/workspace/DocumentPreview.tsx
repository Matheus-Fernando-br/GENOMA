"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { PAGE_W } from "@/components/document/primitives";

/** Mostra as folhas A4 em escala reduzida, sem alterar o layout real do documento. */
export default function DocumentPreview({ children, width = PAGE_W }: { children: ReactNode; width?: number }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.6);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    const update = () => {
      setScale(Math.min(1, o.clientWidth / width));
      setHeight(i.offsetHeight);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, [width]);

  return (
    <div ref={outer} className="w-full">
      <div style={{ width: width * scale, height: height * scale }} className="mx-auto">
        <div
          ref={inner}
          className="preview-pages"
          style={{ width, transform: `scale(${scale})`, transformOrigin: "top left" }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
