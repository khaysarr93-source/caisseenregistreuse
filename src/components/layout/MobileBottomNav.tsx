"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  LayoutGrid,
  SlidersHorizontal,
  ShoppingCart,
  MessageCircle,
  X,
  ArrowRight,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { DynamicIcon } from "@/components/ui/DynamicIcon";
import { buildWhatsAppUrl, cn } from "@/lib/utils";

export function MobileBottomNav() {
  const pathname = usePathname();
  const { settings, categories, cartCount } = useStore();
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (pathname?.startsWith("/admin")) return null;

  const activeCategories = categories
    .filter((c) => c.isActive)
    .sort((a, b) => a.order - b.order);

  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsapp,
    "Bonjour SenServices Technology, j'ai besoin d'un renseignement sur vos caisses enregistreuses."
  );

  return (
    <>
      {/* Tiroir Bottom-Sheet des catégories */}
      {drawerOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-3xl max-h-[80vh] flex flex-col shadow-2xl pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 pt-3 pb-3 border-b border-slate-100 flex items-center justify-between">
              <div>
                <div className="h-1 w-10 rounded-full bg-slate-300 mx-auto mb-2" />
                <h2 className="text-base font-extrabold text-[var(--color-primary)]">
                  Catégories POS
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Fermer"
                className="h-10 w-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-3 grid grid-cols-1 gap-1.5">
              {activeCategories.map((cat) => (
                <Link
                  key={cat.id}
                  href={`/catalogue?categorie=${cat.slug}`}
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 px-3.5 py-3 min-h-[48px] rounded-xl border border-slate-100 bg-slate-50/70 active:bg-[var(--color-secondary)]/10 transition"
                >
                  <span className="h-9 w-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[var(--color-secondary)] shrink-0">
                    <DynamicIcon name={cat.icon} className="h-4 w-4" />
                  </span>
                  <span className="text-sm font-bold text-slate-900 flex-1">
                    {cat.name}
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-400" />
                </Link>
              ))}
            </div>

            <div className="p-3 border-t border-slate-100 grid grid-cols-2 gap-2">
              <Link
                href="/catalogue"
                onClick={() => setDrawerOpen(false)}
                className="h-11 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 flex items-center justify-center"
              >
                Tout le catalogue
              </Link>
              <Link
                href="/suivi"
                onClick={() => setDrawerOpen(false)}
                className="h-11 rounded-xl bg-[var(--color-primary)] text-white text-xs font-bold flex items-center justify-center"
              >
                Suivre une commande
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Barre inférieure fixe */}
      <nav
        aria-label="Navigation principale mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 shadow-[0_-4px_20px_rgba(15,43,91,0.08)] pb-safe"
      >
        <div className="grid grid-cols-5 h-16">
          <Link
            href="/"
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-semibold transition",
              pathname === "/" ? "text-[var(--color-secondary)]" : "text-slate-500"
            )}
          >
            <span
              className={cn(
                "inline-flex items-center justify-center h-8 w-8 rounded-xl",
                pathname === "/" && "bg-[var(--color-secondary)]/10"
              )}
            >
              <Home className="h-4 w-4" />
            </span>
            <span className="leading-none">Accueil</span>
          </Link>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-semibold transition cursor-pointer",
              pathname?.startsWith("/catalogue") ||
                pathname?.startsWith("/produit") ||
                drawerOpen
                ? "text-[var(--color-secondary)]"
                : "text-slate-500"
            )}
          >
            <span
              className={cn(
                "inline-flex items-center justify-center h-8 w-8 rounded-xl",
                (pathname?.startsWith("/catalogue") || drawerOpen) &&
                  "bg-[var(--color-secondary)]/10"
              )}
            >
              <LayoutGrid className="h-4 w-4" />
            </span>
            <span className="leading-none">Catégories</span>
          </button>

          <Link
            href="/configurateur"
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-semibold transition",
              pathname?.startsWith("/configurateur")
                ? "text-[var(--color-secondary)]"
                : "text-slate-500"
            )}
          >
            <span className="inline-flex items-center justify-center h-8 w-8 rounded-xl bg-[var(--color-accent)] text-white shadow-sm">
              <SlidersHorizontal className="h-4 w-4" />
            </span>
            <span className="leading-none">Configurateur</span>
          </Link>

          <Link
            href="/panier"
            className={cn(
              "relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-semibold transition",
              pathname?.startsWith("/panier")
                ? "text-[var(--color-secondary)]"
                : "text-slate-500"
            )}
          >
            <span
              className={cn(
                "relative inline-flex items-center justify-center h-8 w-8 rounded-xl",
                pathname?.startsWith("/panier") && "bg-[var(--color-secondary)]/10"
              )}
            >
              <ShoppingCart className="h-4 w-4" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[var(--color-accent)] text-white text-[9px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </span>
            <span className="leading-none">Panier</span>
          </Link>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-semibold text-emerald-600"
          >
            <span className="inline-flex items-center justify-center h-8 w-8 rounded-xl bg-emerald-50">
              <MessageCircle className="h-4 w-4" />
            </span>
            <span className="leading-none">WhatsApp</span>
          </a>
        </div>
      </nav>
    </>
  );
}
