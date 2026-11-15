"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Product } from "@/lib/types";
import { FeaturedCard } from "./product-card";
import { HEADING } from "./tema-ui";

export function FeaturedCarousel({ products, onOpen }: { products: Product[]; onOpen: (p: Product) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [update]);

  const scroll = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: "smooth" });

  if (!products.length) return null;
  return (
    <section aria-labelledby="destaques-title" className="mt-6">
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 id="destaques-title" className={`flex items-center gap-2 text-lg font-bold tracking-tight sm:text-xl ${HEADING}`}>
          <span className="grid size-7 place-items-center rounded-full bg-[var(--brand-soft)] text-primary">
            <Star className="size-4 fill-current" aria-hidden />
          </span>
          Destaques
        </h2>
        <div className="hidden gap-2 md:flex">
          <Button variant="outline" size="icon" className="rounded-full" onClick={() => scroll(-1)} disabled={edges.start} aria-label="Destaques anteriores">
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon" className="rounded-full" onClick={() => scroll(1)} disabled={edges.end} aria-label="Próximos destaques">
            <ChevronRight />
          </Button>
        </div>
      </div>
      <div
        ref={ref}
        onScroll={update}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pt-1 pb-3 sm:gap-4 lg:mx-0 lg:scroll-px-0 lg:px-0"
      >
        {products.map((p) => (
          <FeaturedCard key={p.id} product={p} onOpen={onOpen} />
        ))}
      </div>
    </section>
  );
}
