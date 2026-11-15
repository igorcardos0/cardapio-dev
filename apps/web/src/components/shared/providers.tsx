"use client";

import { useEffect } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/lib/store/auth";
import { useCart } from "@/lib/store/cart";
import { RoleSwitcher } from "./role-switcher";

export function Providers({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    void useAuth.persist.rehydrate();
    void useCart.persist.rehydrate();
    const onStorage = (e: StorageEvent) => {
      if (e.key === "cardapio-auth") void useAuth.persist.rehydrate();
      if (e.key === "cardapio-cart") void useCart.persist.rehydrate();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return (
    <TooltipProvider>
      {children}
      <RoleSwitcher />
      <Toaster richColors position="top-right" closeButton />
    </TooltipProvider>
  );
}
