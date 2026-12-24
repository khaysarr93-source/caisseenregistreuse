"use client";

import Link from "next/link";
import {
  X,
  Minus,
  Plus,
  Trash2,
  ShoppingBag,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatXof } from "@/lib/utils";

export function CartDrawer() {
  const {
    cart,
    cartCount,
    cartSubtotalXof,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateCartQty,
    removeFromCart,
    toastMessage,
  } = useStore();

  return (
    <>
      {/* Toast discret d'ajout au panier */}
      {toastMessage && !cartDrawerOpen && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-3 md:right-6 z-50 max-w-sm rounded-2xl bg-[var(--color-primary)] text-white shadow-xl border border-white/15 px-4 py-3 flex items-center gap-3"
        >
          <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
          <span className="text-xs sm:text-sm font-semibold line-clamp-2 flex-1">
            {toastMessage}
          </span>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="text-xs font-extrabold text-[var(--color-accent)] hover:underline whitespace-nowrap cursor-pointer"
          >
            Voir panier
          </button>
        </div>
      )}

      {/* Tiroir Panier latéral */}
      {cartDrawerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
          onClick={() => setCartDrawerOpen(false)}
        >
          <aside
            aria-label="Panier rapide"
            className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[var(--color-primary)] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="h-5 w-5 text-[var(--color-accent)]" />
                <h2 className="font-extrabold text-base">
                  Mon panier ({cartCount})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                aria-label="Fermer le panier"
                className="h-9 w-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {cart.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
                <ShoppingBag className="h-12 w-12 text-slate-300" />
                <p className="font-bold text-slate-800">Votre panier est vide</p>
                <p className="text-xs text-slate-500">
                  Parcourez nos équipements certifiés ou composez un pack remisé.
                </p>
                <Link
                  href="/configurateur"
                  onClick={() => setCartDrawerOpen(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-bold px-4 h-10"
                >
                  Composer mon pack
                </Link>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-4">
                  {cart.map((item) => (
                    <div key={item.id} className="py-3 flex gap-3">
                      <img
                        src={item.imageUrl || "/images/hero-commerce.webp"}
                        alt={item.title}
                        className="h-16 w-20 rounded-xl object-cover bg-slate-100 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-2 leading-snug">
                            {item.title}
                          </h3>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.id)}
                            aria-label="Retirer"
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.id, item.quantity - 1)}
                              className="h-7 w-7 flex items-center justify-center hover:bg-white cursor-pointer"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-6 text-center text-xs font-bold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.id, item.quantity + 1)}
                              className="h-7 w-7 flex items-center justify-center hover:bg-white cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="text-sm font-extrabold text-[var(--color-accent)]">
                            {formatXof(item.unitPriceXof * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-t border-slate-200 p-4 space-y-3 bg-slate-50">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-semibold text-slate-600">
                      Sous-total estimatif TTC
                    </span>
                    <span className="text-xl font-extrabold text-[var(--color-accent)]">
                      {formatXof(cartSubtotalXof)}
                    </span>
                  </div>
                  <Link
                    href="/panier"
                    onClick={() => setCartDrawerOpen(false)}
                    className="w-full h-12 rounded-xl bg-[var(--color-accent)] hover:opacity-95 text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm"
                  >
                    Finaliser ma commande
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setCartDrawerOpen(false)}
                    className="w-full h-10 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    Continuer mes achats
                  </button>
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
