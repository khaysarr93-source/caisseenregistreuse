"use client";

import Link from "next/link";
import { ShoppingCart, Check, Eye, X, ArrowRight, ExternalLink } from "lucide-react";
import { useState } from "react";
import type { Product } from "@/types/pos";
import { useStore } from "@/context/StoreContext";
import { cn, formatXof } from "@/lib/utils";

export function ProductCard({ product }: { product: Product }) {
  const { addToCart } = useStore();
  const [added, setAdded] = useState(false);
  const [quickViewOpen, setQuickViewOpen] = useState(false);
  const [qty, setQty] = useState(1);

  const handleAdd = (quantity = 1) => {
    addToCart({
      id: `product-${product.id}`,
      type: "product",
      productId: product.id,
      title: product.title,
      unitPriceXof: product.priceXof,
      quantity,
      imageUrl: product.images[0],
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1500);
  };

  return (
    <>
      <article className="bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md hover:border-[var(--color-secondary)]/50 transition flex flex-col overflow-hidden group">
        <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
          <Link href={`/produit/${product.slug}`} className="block w-full h-full">
            <img
              src={product.images[0] || "/images/hero-commerce.webp"}
              alt={product.title}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          </Link>
          {product.badge && (
            <span
              className={cn(
                "absolute top-2 left-2 text-[10px] sm:text-[11px] font-bold px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full shadow-xs",
                product.badge === "Nouveau" &&
                  "bg-[var(--color-secondary)] text-white",
                product.badge === "Populaire" &&
                  "bg-[var(--color-accent)] text-white",
                product.badge === "Sur devis" &&
                  "bg-[var(--color-primary)] text-white"
              )}
            >
              {product.badge}
            </span>
          )}
          <button
            type="button"
            onClick={() => setQuickViewOpen(true)}
            aria-label={`Aperçu rapide de ${product.title}`}
            title="Aperçu rapide"
            className="absolute top-2 right-2 h-8 w-8 sm:h-9 sm:w-9 rounded-full bg-white/90 hover:bg-white text-slate-700 hover:text-[var(--color-secondary)] shadow-xs flex items-center justify-center transition opacity-95 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>

        <div className="p-2.5 sm:p-4 flex flex-col flex-1">
          <Link href={`/produit/${product.slug}`}>
            <h3 className="text-xs sm:text-[15px] font-bold text-slate-900 group-hover:text-[var(--color-secondary)] transition line-clamp-2 leading-snug">
              {product.title}
            </h3>
          </Link>

          <p className="mt-1 sm:mt-1.5 text-[11px] sm:text-xs text-slate-500 line-clamp-2 leading-relaxed">
            {product.shortDescription}
          </p>

          <div className="mt-auto pt-2.5 sm:pt-4 flex items-end justify-between gap-1.5">
            <div className="min-w-0">
              <div className="text-[13px] sm:text-lg font-extrabold text-[var(--color-accent)] leading-tight">
                {formatXof(product.priceXof)}
                {product.priceSuffix ? (
                  <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500">
                    {" "}
                    {product.priceSuffix}
                  </span>
                ) : null}
              </div>
              <div className="text-[10px] sm:text-[11px] text-emerald-600 font-medium">
                {product.stock > 0 ? "En stock" : "Sur commande"}
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleAdd(1)}
              className={cn(
                "inline-flex items-center justify-center gap-1.5 rounded-xl h-9 w-9 sm:h-11 sm:w-auto sm:px-3 min-w-[36px] sm:min-w-[44px] text-xs font-bold transition cursor-pointer shrink-0",
                added
                  ? "bg-emerald-600 text-white"
                  : "bg-[var(--color-primary)] hover:bg-[var(--color-secondary)] text-white"
              )}
              aria-label={`Ajouter ${product.title} au panier`}
            >
              {added ? (
                <>
                  <Check className="h-4 w-4" />
                  <span className="hidden sm:inline">Ajouté</span>
                </>
              ) : (
                <>
                  <ShoppingCart className="h-4 w-4" />
                  <span className="hidden sm:inline">Ajouter</span>
                </>
              )}
            </button>
          </div>
        </div>
      </article>

      {/* Modale Aperçu rapide */}
      {quickViewOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setQuickViewOpen(false)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl grid grid-cols-1 md:grid-cols-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-slate-100 aspect-[4/3] md:aspect-auto md:min-h-[320px]">
              <img
                src={product.images[0] || "/images/hero-commerce.webp"}
                alt={product.title}
                className="w-full h-full object-cover"
              />
              {product.badge && (
                <span className="absolute top-3 left-3 rounded-full bg-[var(--color-accent)] text-white text-[11px] font-bold px-2.5 py-1">
                  {product.badge}
                </span>
              )}
            </div>

            <div className="p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-lg font-extrabold text-[var(--color-primary)] leading-snug">
                  {product.title}
                </h3>
                <button
                  type="button"
                  onClick={() => setQuickViewOpen(false)}
                  aria-label="Fermer"
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="flex items-baseline gap-2.5 flex-wrap">
                <span className="text-2xl font-extrabold text-[var(--color-accent)]">
                  {formatXof(product.priceXof)}
                  {product.priceSuffix ? (
                    <span className="text-xs font-semibold text-slate-500">
                      {" "}
                      {product.priceSuffix}
                    </span>
                  ) : null}
                </span>
                <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                  {product.stock > 0 ? `${product.stock} en stock` : "Sur commande"}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {product.longDescription || product.shortDescription}
              </p>

              {product.features && product.features.length > 0 && (
                <ul className="space-y-1 text-xs text-slate-700 bg-slate-50 rounded-xl p-2.5 border border-slate-100 max-h-36 overflow-y-auto">
                  {product.features.slice(0, 5).map((feat, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              )}

              <dl className="divide-y divide-slate-100 text-xs border-y border-slate-100 py-1 max-h-32 overflow-y-auto">
                {Object.entries(product.specs || {}).map(([k, v]) => (
                  <div key={k} className="py-1.5 flex justify-between gap-3">
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="font-semibold text-slate-900 text-right">{v}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-auto pt-2 flex gap-2">
                <div className="inline-flex items-center border border-slate-200 rounded-xl bg-slate-50 h-11">
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="w-9 h-full font-bold cursor-pointer"
                  >
                    −
                  </button>
                  <span className="w-7 text-center text-xs font-bold">{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => q + 1)}
                    className="w-9 h-full font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleAdd(qty);
                    setQuickViewOpen(false);
                  }}
                  className="flex-1 h-11 rounded-xl bg-[var(--color-accent)] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ShoppingCart className="h-4 w-4" />
                  Ajouter
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-4">
                <Link
                  href={`/produit/${product.slug}`}
                  onClick={() => setQuickViewOpen(false)}
                  className="text-xs font-bold text-[var(--color-secondary)] hover:underline inline-flex items-center justify-center gap-1"
                >
                  Voir la fiche complète
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                {product.officialUrl && (
                  <a
                    href={product.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-slate-700 hover:text-[var(--color-secondary)] hover:underline inline-flex items-center justify-center gap-1"
                  >
                    Site officiel
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
