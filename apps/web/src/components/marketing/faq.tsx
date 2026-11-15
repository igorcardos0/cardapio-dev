"use client";

import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

export interface FaqItem {
  q: string;
  a: string;
}

export function Faq({ items }: { items: FaqItem[] }) {
  return (
    <Accordion className="divide-y rounded-2xl border bg-card px-2 shadow-sm sm:px-4">
      {items.map((it, i) => (
        <AccordionItem key={i} value={`faq-${i}`} className="border-b-0">
          <AccordionTrigger className="py-5 text-base font-semibold hover:no-underline">{it.q}</AccordionTrigger>
          <AccordionContent className="pr-8 pb-5 text-[15px] leading-relaxed text-muted-foreground">{it.a}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
