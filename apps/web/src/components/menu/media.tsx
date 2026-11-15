import Image from "next/image";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";
import { isDataUrl } from "./lib";

const isOptimizable = (src: string) => src.startsWith("https://images.unsplash.com/");

/**
 * Imagem que preenche o pai (pai precisa ser `relative` com tamanho).
 * Unsplash → next/image; data URL/outros → <img loading="lazy">.
 */
export function Media({
  src,
  alt,
  sizes,
  className,
  priority,
}: {
  src?: string;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
}) {
  if (!src) {
    return (
      <div className={cn("absolute inset-0 grid place-items-center bg-muted text-muted-foreground", className)} aria-hidden>
        <ImageOff className="size-6 opacity-60" />
      </div>
    );
  }
  if (isDataUrl(src) || !isOptimizable(src)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        className={cn("absolute inset-0 size-full object-cover", className)}
      />
    );
  }
  return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={cn("object-cover", className)} />;
}
