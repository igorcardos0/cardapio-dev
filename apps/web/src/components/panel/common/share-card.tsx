"use client";

import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopyButton, Panel, QrCodeImage } from "@/components/shared/kit";

/** Link público + copiar + QR Code para mesa/balcão */
export function ShareCard({ title, description, url, viewLabel, qrUrl, qrName }: { title: string; description: string; url: string; viewLabel: string; qrUrl?: string; qrName: string }) {
  return (
    <Panel title={title} description={description}>
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
        <QrCodeImage value={qrUrl ?? url} size={140} download={qrName} />
        <div className="w-full min-w-0 flex-1 space-y-3">
          <div className="truncate rounded-lg border bg-muted/50 px-3 py-2 font-mono text-xs" title={url}>
            {url}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" nativeButton={false} render={<a href={url} target="_blank" rel="noreferrer" />}>
              <ExternalLink /> {viewLabel}
            </Button>
            <CopyButton value={url} label="Copiar link" />
          </div>
          <p className="text-xs text-muted-foreground">Imprima o QR Code e coloque nas mesas, no balcão ou na embalagem. As visitas por ele aparecem como “QR da mesa” nos relatórios.</p>
        </div>
      </div>
    </Panel>
  );
}
