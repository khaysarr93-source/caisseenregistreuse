"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Search, SlidersHorizontal, RotateCcw } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { DynamicIcon } from "@/components/ui/DynamicIcon";
import { ProductCard } from "@/components/home/ProductCard";
import { cn } from "@/lib/utils";

function CatalogueContent() {
  const searchParams = useSearchParams();
  const { categories, products } = useStore();

  const initialCat = searchParams.get("categorie") || "all";
  const initialQuery = searchParams.get("q") || "";

  const [selectedSlug, setSelectedSlug] = useState(initialCat);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [badgeFilter, setBadgeFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"featured" | "price-asc" | "price-desc">("featured");

  useEffect(() => {
    setSelectedSlug(searchParams.get("categorie") || "all");
  }, [searchParams]);

  useEffect(() => {
    const q = searchParams.get("q");
    if (q !== null) setSearchQuery(q);
  }, [searchParams]);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.isActive).sort((a, b) => a.order - b.order),
    [categories]
  );

  const selectedCategory = activeCategories.find((c) => c.slug === selectedSlug);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (!p.isActive) return false;
      if (selectedCategory && p.categoryId !== selectedCategory.id) return false;
      if (badgeFilter !== "all" && p.badge !== badgeFilter) return false;
      if (q) {
        const hay = `${p.title} ${p.shortDescription} ${Object.values(p.specs || {}).join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === "price-asc") {
      return [...list].sort((a, b) => a.priceXof - b.priceXof);
    }
    if (sortBy === "price-desc") {
      return [...list].sort((a, b) => b.priceXof - a.priceXof);
    }
    return [...list].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }, [products, selectedCategory, badgeFilter, searchQuery, sortBy]);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-4 py-6 pb-24 md:pb-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-primary)]">
            {selectedCategory ? selectedCategory.name : "Catalogue complet POS"}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {selectedCategory?.description ||
              "Tous nos terminaux tactiles, périphériques, logiciels et consommables en FCFA (XOF)."}
          </p>
        </div>

        <Link
          href="/configurateur"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] text-white font-bold text-sm px-4 py-2.5 min-h-[44px] shrink-0"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Composer un pack remisé
        </Link>
      </div>

      {/* Barre catégories défilable */}
      <div className="-mx-3 px-3 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-2 w-max pb-1">
          <button
            type="button"
            onClick={() => setSelectedSlug("all")}
            className={cn(
              "px-3.5 py-2 rounded-xl border text-xs font-bold min-h-[42px] whitespace-nowrap transition cursor-pointer",
              selectedSlug === "all"
                ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]"
                : "bg-white text-slate-700 border-slate-200 hover:border-[var(--color-secondary)]"
            )}
          >
            Toutes les catégories
          </button>
          {activeCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedSlug(cat.slug)}
              className={cn(
                "inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold min-h-[42px] whitespace-nowrap transition cursor-pointer",
                selectedSlug === cat.slug
                  ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]"
                  : "bg-white text-slate-700 border-slate-200 hover:border-[var(--color-secondary)]"
              )}
            >
              <DynamicIcon name={cat.icon} className="h-4 w-4 shrink-0" />
              <span>{cat.name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Filtres & tri */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 flex flex-col md:flex-row gap-3 items-stretch md:items-center">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrer par modèle, marque, format (80 mm, Odoo, Sage...)"
            className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)]/30"
          />
        </div>

        <div className="flex flex-wrap sm:flex-nowrap gap-2">
          <select
            value={badgeFilter}
            onChange={(e) => setBadgeFilter(e.target.value)}
            className="h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white text-slate-700 flex-1 sm:flex-none"
          >
            <option value="all">Tous les badges</option>
            <option value="Populaire">Populaire</option>
            <option value="Nouveau">Nouveau</option>
            <option value="Sur devis">Sur devis</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white text-slate-700 flex-1 sm:flex-none"
          >
            <option value="featured">Tri : Sélection</option>
            <option value="price-asc">Prix croissant</option>
            <option value="price-desc">Prix décroissant</option>
          </select>

          {(selectedSlug !== "all" || searchQuery || badgeFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSelectedSlug("all");
                setSearchQuery("");
                setBadgeFilter("all");
              }}
              className="h-11 px-3 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Réinitialiser
            </button>
          )}
        </div>
      </div>

      {/* Résultats */}
      <div className="text-xs font-semibold text-slate-500">
        {filteredProducts.length} article{filteredProducts.length > 1 ? "s" : ""} affiché{filteredProducts.length > 1 ? "s" : ""}
      </div>

      {filteredProducts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <p className="text-base font-bold text-slate-800">
            Aucun produit ne correspond à votre recherche.
          </p>
          <p className="text-sm text-slate-500">
            Essayez un autre mot-clé ou composez directement votre solution dans le configurateur.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function CataloguePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-12 text-center text-sm text-slate-500">
          Chargement du catalogue...
        </div>
      }
    >
      <CatalogueContent />
    </Suspense>
  );
}
