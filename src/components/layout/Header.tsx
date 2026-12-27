"use client";

import React, { useMemo, useRef, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  MapPin,
  Clock,
  Phone,
  MessageCircle,
  Search,
  ShoppingCart,
  SlidersHorizontal,
  Settings,
  X,
  ArrowRight,
  PackageCheck,
  Moon,
  Sun,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { buildWhatsAppUrl, formatXof } from "@/lib/utils";

export function Header() {
  const { settings, products, packs, cartCount, setCartDrawerOpen, theme, toggleTheme } =
    useStore();
  const [searchTerm, setSearchTerm] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (q.length < 2) return { products: [], packs: [] };

    const matchedProducts = products
      .filter(
        (p) =>
          p.isActive &&
          `${p.title} ${p.shortDescription} ${Object.values(p.specs || {}).join(" ")}`
            .toLowerCase()
            .includes(q)
      )
      .slice(0, 5);

    const matchedPacks = packs
      .filter(
        (pk) =>
          pk.isActive &&
          `${pk.title} ${pk.sectorLabel} ${pk.description}`
            .toLowerCase()
            .includes(q)
      )
      .slice(0, 2);

    return { products: matchedProducts, packs: matchedPacks };
  }, [searchTerm, products, packs]);

  const hasResults =
    searchResults.products.length > 0 || searchResults.packs.length > 0;

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    setDropdownOpen(false);
    setMobileSearchOpen(false);
    router.push(q ? `/catalogue?q=${encodeURIComponent(q)}` : "/catalogue");
  };

  const whatsappHref = buildWhatsAppUrl(
    settings.whatsapp,
    "Bonjour SenServices Technology, je souhaite un conseil pour choisir une caisse enregistreuse."
  );

  const ResultsDropdown = (
    <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
      {!hasResults ? (
        <div className="p-4 text-xs text-slate-500 text-center">
          Aucun résultat pour « {searchTerm} ». Appuyez sur Entrée pour explorer tout le catalogue.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
          {searchResults.packs.map((pk) => (
            <Link
              key={pk.id}
              href={`/configurateur?secteur=${pk.sector}`}
              onClick={() => {
                setDropdownOpen(false);
                setMobileSearchOpen(false);
              }}
              className="flex items-center gap-3 p-3 hover:bg-slate-50 transition"
            >
              <div className="h-10 w-10 rounded-lg bg-[var(--color-primary)]/10 text-[var(--color-primary)] flex items-center justify-center shrink-0">
                <PackageCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold uppercase text-[var(--color-secondary)]">
                  Pack • {pk.sectorLabel}
                </div>
                <div className="text-sm font-bold text-slate-900 truncate">
                  {pk.title}
                </div>
              </div>
              <span className="text-[11px] font-bold text-[var(--color-accent)] shrink-0">
                -{pk.discountPercent}%
              </span>
            </Link>
          ))}

          {searchResults.products.map((p) => (
            <Link
              key={p.id}
              href={`/produit/${p.slug}`}
              onClick={() => {
                setDropdownOpen(false);
                setMobileSearchOpen(false);
              }}
              className="flex items-center gap-3 p-3 hover:bg-slate-50 transition"
            >
              <img
                src={p.images[0] || "/images/hero-commerce.webp"}
                alt={p.title}
                className="h-11 w-14 rounded-lg object-cover bg-slate-100 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-slate-900 truncate">
                  {p.title}
                </div>
                <div className="text-xs text-slate-500 truncate">
                  {p.shortDescription}
                </div>
              </div>
              <span className="text-xs font-extrabold text-[var(--color-accent)] whitespace-nowrap shrink-0">
                {formatXof(p.priceXof)}
              </span>
            </Link>
          ))}

          <button
            type="button"
            onClick={handleSearch}
            className="w-full p-2.5 text-xs font-bold text-[var(--color-secondary)] hover:bg-slate-50 flex items-center justify-center gap-1 cursor-pointer"
          >
            Voir tous les résultats
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 shadow-xs">
      {/* Top bar infos officielles */}
      <div className="hidden md:block bg-[var(--color-primary)] text-white text-xs">
        <div className="max-w-7xl mx-auto px-4 h-9 flex items-center justify-between gap-4">
          <div className="flex items-center gap-5 min-w-0 truncate">
            <span className="inline-flex items-center gap-1.5 opacity-90 truncate">
              <MapPin className="h-3.5 w-3.5 text-[var(--color-accent)] shrink-0" />
              {settings.address}
            </span>
            <span className="hidden lg:inline-flex items-center gap-1.5 opacity-90 truncate">
              <Clock className="h-3.5 w-3.5 text-sky-300 shrink-0" />
              {settings.hours}
            </span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <Link href="/suivi" className="hover:text-sky-200 transition font-medium">
              Suivre une commande
            </Link>
            <Link href="/contact" className="hover:text-sky-200 transition font-medium">
              Contact
            </Link>
            <a
              href={`tel:${settings.phone.replace(/\s+/g, "")}`}
              className="inline-flex items-center gap-1.5 hover:text-sky-200 transition"
            >
              <Phone className="h-3.5 w-3.5" />
              {settings.phone}
            </a>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-emerald-300 hover:text-emerald-200 transition"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp {settings.whatsapp}
            </a>
          </div>
        </div>
      </div>

      {/* Header principal */}
      <div className="max-w-7xl mx-auto px-2.5 sm:px-4 h-[60px] sm:h-16 md:h-[72px] flex items-center gap-1.5 sm:gap-3 md:gap-6">
        <Link
          href="/"
          className="shrink-0 flex items-center gap-2 min-w-0 logo-dark-pill transition"
        >
          <img
            src={settings.logoUrl || "/images/logo-senservices.svg"}
            alt={settings.brandName}
            className="h-8 sm:h-10 md:h-11 max-w-[132px] sm:max-w-none w-auto object-contain"
          />
        </Link>

        {/* Barre de recherche instantanée desktop */}
        <div ref={searchBoxRef} className="hidden md:block flex-1 max-w-xl relative">
          <form onSubmit={handleSearch} className="relative">
            <input
              type="search"
              value={searchTerm}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setDropdownOpen(true);
              }}
              placeholder="Rechercher une caisse tactile, imprimante 80 mm, Odoo, bobines..."
              className="w-full h-11 pl-4 pr-12 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)]/40 focus:border-[var(--color-secondary)] transition"
            />
            <button
              type="submit"
              aria-label="Rechercher"
              className="absolute right-1.5 top-1.5 h-8 w-8 rounded-lg bg-[var(--color-primary)] text-white flex items-center justify-center hover:opacity-90 cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>
          {dropdownOpen && searchTerm.trim().length >= 2 && ResultsDropdown}
        </div>

        {/* Actions */}
        <nav className="ml-auto flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => setMobileSearchOpen((v) => !v)}
            aria-label="Rechercher"
            className="md:hidden inline-flex items-center justify-center h-10 w-10 sm:h-11 sm:w-11 rounded-xl border border-slate-200 bg-white text-slate-700 shrink-0"
          >
            {mobileSearchOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Search className="h-5 w-5" />
            )}
          </button>

          <Link
            href="/catalogue"
            className="hidden lg:inline-flex items-center px-3 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
          >
            Catalogue
          </Link>

          <Link
            href="/configurateur"
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-sm font-bold text-white bg-[var(--color-accent)] hover:opacity-95 shadow-sm transition min-h-[44px]"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Composer mon pack</span>
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            title={theme === "dark" ? "Passer en mode jour" : "Passer en mode nuit"}
            aria-label={theme === "dark" ? "Passer en mode jour" : "Passer en mode nuit"}
            className="inline-flex items-center justify-center h-10 w-10 sm:h-11 sm:w-11 rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-[var(--color-secondary)] transition cursor-pointer shrink-0"
          >
            {theme === "dark" ? (
              <Sun className="h-5 w-5 text-amber-400" />
            ) : (
              <Moon className="h-5 w-5 text-slate-700" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            className="relative inline-flex items-center justify-center gap-1.5 h-10 px-2.5 sm:h-11 sm:px-3 rounded-xl border border-slate-200 bg-white text-slate-800 hover:border-[var(--color-secondary)] transition min-w-[40px] sm:min-w-[44px] cursor-pointer shrink-0"
            aria-label={`Panier (${cartCount} articles)`}
          >
            <ShoppingCart className="h-5 w-5 text-[var(--color-primary)]" />
            <span className="hidden md:inline text-sm font-semibold">Panier</span>
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[var(--color-accent)] text-white text-[11px] font-bold flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </button>

          <Link
            href="/admin"
            title="Espace Administration"
            aria-label="Administration"
            className="inline-flex items-center justify-center h-10 w-10 sm:h-11 sm:w-11 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-[var(--color-primary)] hover:border-[var(--color-primary)] transition shrink-0"
          >
            <Settings className="h-5 w-5" />
          </Link>
        </nav>
      </div>

      {/* Barre de recherche mobile dépliable */}
      {mobileSearchOpen && (
        <div className="md:hidden px-3 pb-3 relative">
          <form onSubmit={handleSearch} className="relative">
            <input
              type="search"
              autoFocus
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Caisse, imprimante, Odoo, bobines..."
              className="w-full h-11 pl-4 pr-12 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)]/40"
            />
            <button
              type="submit"
              aria-label="Valider la recherche"
              className="absolute right-1.5 top-1.5 h-8 w-8 rounded-lg bg-[var(--color-primary)] text-white flex items-center justify-center"
            >
              <Search className="h-4 w-4" />
            </button>
          </form>
          {searchTerm.trim().length >= 2 && (
            <div className="relative">{ResultsDropdown}</div>
          )}
        </div>
      )}
    </header>
  );
}
