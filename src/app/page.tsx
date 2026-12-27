"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Headphones,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  ShoppingCart,
  ChevronDown,
  ExternalLink,
  Layers,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { SECTORS } from "@/lib/data/seed-data";
import { calculateConfiguratorPricing } from "@/lib/pricing";
import { DynamicIcon } from "@/components/ui/DynamicIcon";
import { HeroSlider } from "@/components/home/HeroSlider";
import { ProductCard } from "@/components/home/ProductCard";
import { cn, formatXof } from "@/lib/utils";
import type { Pack, SectorId } from "@/types/pos";

export default function HomePage() {
  const { settings, categories, products, packs, addToCart } = useStore();
  const [selectedSector, setSelectedSector] = useState<SectorId | "all">("all");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const softwareProducts = useMemo(
    () => products.filter((p) => p.isActive && p.configuratorType === "software"),
    [products]
  );

  const suiteFoxProducts = useMemo(
    () =>
      softwareProducts.filter(
        (sw) =>
          sw.id.startsWith("prod-sw-fox-") ||
          sw.officialUrl?.includes("senservicestechnology.online")
      ),
    [softwareProducts]
  );

  const partnerSoftwareProducts = useMemo(
    () =>
      softwareProducts.filter(
        (sw) =>
          !sw.id.startsWith("prod-sw-fox-") &&
          !sw.officialUrl?.includes("senservicestechnology.online")
      ),
    [softwareProducts]
  );

  const faqItems = [
    {
      q: "Quels moyens de paiement acceptez-vous au Sénégal ?",
      a: "Nous acceptons Wave, Orange Money, le virement bancaire (entreprises/facturation pro) ainsi que le règlement en espèces à la livraison au Sénégal et en sous-région.",
    },
    {
      q: "L'installation et la formation sont-elles assurées sur site ?",
      a: "Oui ! Nos techniciens interviennent sur site sous 24 à 48h ouvrées à Dakar, Mbour et Thiès. Pour la sous-région (Côte d'Ivoire, Bénin, Guinée), nous assurons l'expédition, le pré-paramétrage en atelier et la formation en visio.",
    },
    {
      q: "Les caisses fonctionnent-elles en cas de coupure Internet ?",
      a: "Oui. Suite Fox (FoxGescom, FoxPressing, FoxLavage), Odoo POS et nos solutions Windows/Android disposent d'un mode hors-ligne fiable permettant de continuer à encaisser et d'imprimer vos tickets sans interruption. Nous recommandons également nos onduleurs 650 VA / 1000 VA contre les coupures électriques.",
    },
    {
      q: "Quelle est la garantie sur le matériel POS ?",
      a: "Tout le matériel neuf certifié bénéficie d'une garantie de 12 mois SenServices Technology avec support local 6j/7 par téléphone et WhatsApp (+221 78 490 46 98).",
    },
  ];

  const activeCategories = useMemo(
    () =>
      categories
        .filter((c) => c.isActive)
        .sort((a, b) => a.order - b.order),
    [categories]
  );

  const filteredPacks = useMemo(
    () =>
      packs.filter(
        (p) =>
          p.isActive && (selectedSector === "all" || p.sector === selectedSector)
      ),
    [packs, selectedSector]
  );

  const featuredProducts = useMemo(
    () =>
      products
        .filter((p) => p.isActive && (p.featured || p.badge === "Populaire"))
        .slice(0, 8),
    [products]
  );

  const computePackPrice = (pack: Pack) => {
    const firstTerminal = pack.items.find(
      (i) => products.find((p) => p.id === i.productId)?.configuratorType === "terminal"
    );
    const peripherals = pack.items.filter(
      (i) => i.productId !== firstTerminal?.productId
    );
    return calculateConfiguratorPricing({
      terminalId: firstTerminal?.productId || null,
      terminalQty: firstTerminal?.quantity || 1,
      selectedPeripherals: peripherals,
      softwareId: pack.softwareId || null,
      selectedServiceIds: pack.serviceIds || [],
      products,
      discountRules: settings.discountRules,
      packOverridePercent: pack.discountPercent,
    });
  };

  const handleAddPack = (pack: Pack) => {
    const calc = computePackPrice(pack);
    addToCart({
      id: `pack-${pack.id}`,
      type: "pack",
      packId: pack.id,
      sector: pack.sector,
      title: pack.title,
      unitPriceXof: calc.estimatedTotalXof,
      quantity: 1,
      imageUrl: pack.imageUrl,
      discountPercent: calc.discountPercent,
      configDetails: calc.lines.map((l) => ({
        productId: l.productId,
        title: l.title,
        quantity: l.quantity,
        unitPriceXof: l.unitPriceXof,
        group: l.group,
      })),
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-4 pt-4 pb-8 space-y-8 sm:space-y-10">
      {/* Above the fold : Desktop 12 colonnes (3 menu + 9 slider), Mobile slider puis barre horizontale */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Menu vertical des catégories (Desktop) */}
        <aside className="hidden lg:flex lg:col-span-3 flex-col bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="bg-[var(--color-primary)] text-white px-4 py-3 text-sm font-bold flex items-center justify-between">
            <span>Catégories POS</span>
            <span className="text-[11px] font-medium bg-white/15 px-2 py-0.5 rounded-full">
              {activeCategories.length}
            </span>
          </div>
          <nav className="flex-1 divide-y divide-slate-100">
            {activeCategories.map((cat) => (
              <Link
                key={cat.id}
                href={`/catalogue?categorie=${cat.slug}`}
                className="flex items-center gap-3 px-4 py-2.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-50 hover:text-[var(--color-secondary)] transition group"
              >
                <span className="text-[var(--color-secondary)] group-hover:scale-110 transition-transform shrink-0">
                  <DynamicIcon name={cat.icon} className="h-4 w-4" />
                </span>
                <span className="truncate flex-1">{cat.name}</span>
                <ArrowRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 transition shrink-0" />
              </Link>
            ))}
          </nav>
        </aside>

        {/* Grand Diaporama Hero Slider */}
        <div className="lg:col-span-9 min-w-0">
          <HeroSlider slides={settings.slides} />
        </div>

        {/* Barre horizontale défilable des catégories (Mobile & Tablette) */}
        <div className="lg:hidden -mx-3 px-3 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-2 pb-1 w-max">
            {activeCategories.map((cat) => (
              <Link
                key={cat.id}
                href={`/catalogue?categorie=${cat.slug}`}
                className="inline-flex items-center gap-2 rounded-xl bg-white border border-slate-200 px-3.5 py-2.5 min-h-[44px] text-xs font-semibold text-slate-800 whitespace-nowrap shadow-xs active:border-[var(--color-secondary)]"
              >
                <DynamicIcon
                  name={cat.icon}
                  className="h-4 w-4 text-[var(--color-secondary)] shrink-0"
                />
                <span>{cat.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Bandeau de réassurance */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {[
          {
            icon: Truck,
            title: "Installation sur site & en ligne",
            desc: "Dakar, Mbour, Thiès & sous-région",
          },
          {
            icon: Headphones,
            title: "Support technique local 6j/7",
            desc: "Intervention rapide & WhatsApp direct",
          },
          {
            icon: CreditCard,
            title: "Paiement flexible FCFA",
            desc: "Wave, Orange Money, Virement, Espèces",
          },
          {
            icon: ShieldCheck,
            title: "Matériel POS certifié",
            desc: "Garantie 12 mois & stock disponible",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.title}
              className="bg-white rounded-2xl border border-slate-200/80 p-3 sm:p-4 flex flex-col sm:flex-row items-start gap-2 sm:gap-3 shadow-xs"
            >
              <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-[var(--color-secondary)]/10 text-[var(--color-secondary)] flex items-center justify-center shrink-0">
                <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-xs sm:text-sm font-bold text-[var(--color-primary)] leading-snug">
                  {item.title}
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 leading-snug">
                  {item.desc}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Bloc d'accès direct au configurateur */}
      <section className="rounded-2xl bg-gradient-to-br from-[var(--color-primary)] to-[#163E82] text-white p-5 sm:p-8 shadow-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-sky-200 mb-3">
              Configurateur temps réel • FCFA (XOF)
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Composez votre pack caisse en 6 étapes guidées
            </h2>
            <p className="mt-2 text-sm sm:text-base text-white/85">
              Sélectionnez votre secteur d&apos;activité, votre terminal, vos périphériques
              compatibles et votre logiciel (Suite Fox, Odoo ou Sage). Obtenez votre devis
              PDF ou WhatsApp instantanément.
            </p>
          </div>
          <Link
            href="/configurateur"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-accent)] hover:opacity-95 text-white font-bold px-6 py-3.5 min-h-[48px] shadow-md shrink-0 transition"
          >
            <SlidersHorizontal className="h-5 w-5" />
            <span>Composer mon pack</span>
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {SECTORS.map((sector) => (
            <Link
              key={sector.id}
              href={`/configurateur?secteur=${sector.id}`}
              className="rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 p-3.5 flex flex-col gap-2 transition min-h-[44px]"
            >
              <DynamicIcon
                name={sector.icon}
                className="h-5 w-5 text-[var(--color-accent)]"
              />
              <span className="text-xs sm:text-sm font-bold leading-snug">
                {sector.label}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Catalogue des packs phares filtrable par métier */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--color-primary)]">
              Packs phares clés en main
            </h2>
            <p className="text-sm text-slate-600">
              Configurations testées, compatibles et remisées automatiquement.
            </p>
          </div>

          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            <button
              type="button"
              onClick={() => setSelectedSector("all")}
              className={cn(
                "px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap min-h-[40px] border transition cursor-pointer",
                selectedSector === "all"
                  ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]"
                  : "bg-white text-slate-700 border-slate-200 hover:border-[var(--color-secondary)]"
              )}
            >
              Tous les métiers
            </button>
            {SECTORS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedSector(s.id)}
                className={cn(
                  "px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap min-h-[40px] border transition cursor-pointer",
                  selectedSector === s.id
                    ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]"
                    : "bg-white text-slate-700 border-slate-200 hover:border-[var(--color-secondary)]"
                )}
              >
                {s.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPacks.map((pack) => {
            const calc = computePackPrice(pack);
            return (
              <article
                key={pack.id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-xs hover:shadow-md transition overflow-hidden flex flex-col"
              >
                <div className="relative h-44 bg-slate-100">
                  <img
                    src={pack.imageUrl}
                    alt={pack.title}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3 left-3 rounded-full bg-[var(--color-primary)] text-white text-[11px] font-bold px-3 py-1">
                    {pack.sectorLabel}
                  </span>
                  {calc.discountPercent > 0 && (
                    <span className="absolute top-3 right-3 rounded-full bg-[var(--color-accent)] text-white text-[11px] font-bold px-2.5 py-1">
                      -{calc.discountPercent}%
                    </span>
                  )}
                </div>

                <div className="p-4 sm:p-5 flex flex-col flex-1">
                  <h3 className="text-base font-extrabold text-slate-900">
                    {pack.title}
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {pack.description}
                  </p>

                  <ul className="mt-3 space-y-1 text-xs text-slate-600">
                    {calc.lines.slice(0, 4).map((l) => (
                      <li key={l.productId} className="flex items-start gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span className="truncate">{l.title}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-auto pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      {calc.discountXof > 0 && (
                        <div className="text-xs text-slate-400 line-through">
                          {formatXof(calc.subtotalXof)}
                        </div>
                      )}
                      <div className="text-lg font-extrabold text-[var(--color-accent)]">
                        {formatXof(calc.estimatedTotalXof)}
                      </div>
                    </div>

                    <div className="flex gap-1.5">
                      <Link
                        href={`/configurateur?secteur=${pack.sector}`}
                        className="inline-flex items-center justify-center rounded-xl border border-slate-200 hover:border-[var(--color-secondary)] px-3 h-11 text-xs font-bold text-slate-700 transition"
                      >
                        Personnaliser
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleAddPack(pack)}
                        className="inline-flex items-center justify-center rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-secondary)] text-white px-3 h-11 min-w-[44px] transition cursor-pointer"
                        aria-label={`Commander ${pack.title}`}
                      >
                        <ShoppingCart className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Sélection matériel & logiciels */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--color-primary)]">
              Équipements &amp; logiciels populaires
            </h2>
            <p className="text-sm text-slate-600">
              Disponibles à l&apos;unité ou intégrés dans votre pack personnalisé.
            </p>
          </div>
          <Link
            href="/catalogue"
            className="inline-flex items-center gap-1 text-sm font-bold text-[var(--color-secondary)] hover:underline shrink-0"
          >
            Tout voir
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {featuredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Logiciels certifiés : Suite Fox, Odoo POS & Sage */}
      {softwareProducts.length > 0 && (
        <section className="space-y-6">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--color-secondary)]">
              <Layers className="h-4 w-4" />
              Intégration &amp; licences officielles
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--color-primary)] mt-1">
              Logiciels de caisse certifiés : Suite Fox, Odoo &amp; Sage
            </h2>
            <p className="text-sm text-slate-600">
              Choisissez la plateforme adaptée à la taille de votre commerce ou réseau multi-boutiques.
            </p>
          </div>

          {suiteFoxProducts.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm sm:text-base font-extrabold text-[var(--color-primary)]">
                Suite Fox — Logiciels développés par SenServices Technology
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {suiteFoxProducts.map((sw) => (
                  <article
                    key={sw.id}
                    className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col hover:border-[var(--color-secondary)]/60 transition group"
                  >
                    <Link
                      href={`/produit/${sw.slug}`}
                      className="relative block aspect-[16/9] bg-slate-100 overflow-hidden border-b border-slate-100"
                    >
                      <img
                        src={sw.images[0] || "/images/products/prod-software.webp"}
                        alt={sw.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      {sw.badge && (
                        <span className="absolute top-2.5 left-2.5 rounded-full bg-[var(--color-secondary)] text-white text-[10px] font-bold px-2.5 py-0.5 shadow-xs">
                          {sw.badge}
                        </span>
                      )}
                    </Link>
                    <div className="p-4 sm:p-5 flex flex-col gap-3 flex-1">
                      <h4 className="text-base font-extrabold text-[var(--color-primary)]">
                        {sw.title.split("—")[0].trim()}
                      </h4>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {sw.shortDescription}
                      </p>
                      <ul className="space-y-1.5 text-xs text-slate-700">
                        {sw.features && sw.features.length > 0
                          ? sw.features.slice(0, 4).map((feat, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                                <span>{feat}</span>
                              </li>
                            ))
                          : Object.entries(sw.specs || {})
                              .slice(0, 3)
                              .map(([k, v]) => (
                                <li key={k} className="flex items-start gap-1.5">
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                                  <span>
                                    <strong>{k} :</strong> {v}
                                  </span>
                                </li>
                              ))}
                      </ul>
                      <div className="mt-auto pt-3 border-t border-slate-100 space-y-2.5">
                        <div className="flex items-baseline gap-1">
                          <span className="text-base font-extrabold text-[var(--color-accent)]">
                            {formatXof(sw.priceXof)}
                          </span>
                          {sw.priceSuffix && (
                            <span className="text-xs font-semibold text-slate-500">
                              {sw.priceSuffix}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {sw.officialUrl && (
                            <a
                              href={sw.officialUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-xl border border-[var(--color-secondary)]/30 bg-[var(--color-secondary)]/5 hover:bg-[var(--color-secondary)]/10 text-[var(--color-secondary)] text-xs font-bold px-3 h-10 transition"
                            >
                              Site officiel
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <Link
                            href={`/produit/${sw.slug}`}
                            className="inline-flex items-center rounded-xl border border-slate-200 hover:border-[var(--color-secondary)] text-slate-700 text-xs font-bold px-3 h-10 transition"
                          >
                            Voir détails
                          </Link>
                          <Link
                            href={`/configurateur?logiciel=${sw.id}`}
                            className="inline-flex items-center gap-1 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-secondary)] text-white text-xs font-bold px-3.5 h-10 transition"
                          >
                            Configurer
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {partnerSoftwareProducts.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm sm:text-base font-extrabold text-[var(--color-primary)]">
                Intégrations ERP &amp; Comptabilité partenaires
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {partnerSoftwareProducts.map((sw) => (
                  <article
                    key={sw.id}
                    className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col hover:border-[var(--color-secondary)]/60 transition group"
                  >
                    <Link
                      href={`/produit/${sw.slug}`}
                      className="relative block aspect-[16/9] bg-slate-50 overflow-hidden border-b border-slate-100"
                    >
                      <img
                        src={sw.images[0] || "/images/products/prod-software.webp"}
                        alt={sw.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      {sw.badge && (
                        <span className="absolute top-2.5 left-2.5 rounded-full bg-[var(--color-primary)] text-white text-[10px] font-bold px-2.5 py-0.5 shadow-xs">
                          {sw.badge}
                        </span>
                      )}
                    </Link>
                    <div className="p-4 sm:p-5 flex flex-col gap-3 flex-1">
                      <h4 className="text-base font-extrabold text-[var(--color-primary)]">
                        {sw.title.split("—")[0].trim()}
                      </h4>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {sw.shortDescription}
                      </p>
                      <ul className="space-y-1.5 text-xs text-slate-700">
                        {sw.features && sw.features.length > 0
                          ? sw.features.slice(0, 4).map((feat, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                                <span>{feat}</span>
                              </li>
                            ))
                          : Object.entries(sw.specs || {})
                              .slice(0, 3)
                              .map(([k, v]) => (
                                <li key={k} className="flex items-start gap-1.5">
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                                  <span>
                                    <strong>{k} :</strong> {v}
                                  </span>
                                </li>
                              ))}
                      </ul>
                      <div className="mt-auto pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-baseline gap-1">
                          <span className="text-base font-extrabold text-[var(--color-accent)]">
                            {formatXof(sw.priceXof)}
                          </span>
                          {sw.priceSuffix && (
                            <span className="text-xs font-semibold text-slate-500">
                              {sw.priceSuffix}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {sw.officialUrl && (
                            <a
                              href={sw.officialUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-xl border border-[var(--color-secondary)]/30 bg-[var(--color-secondary)]/5 hover:bg-[var(--color-secondary)]/10 text-[var(--color-secondary)] text-xs font-bold px-3 h-10 transition"
                            >
                              Site officiel
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <Link
                            href={`/produit/${sw.slug}`}
                            className="inline-flex items-center rounded-xl border border-slate-200 hover:border-[var(--color-secondary)] text-slate-700 text-xs font-bold px-3 h-10 transition"
                          >
                            Voir détails
                          </Link>
                          <Link
                            href={`/configurateur?logiciel=${sw.id}`}
                            className="inline-flex items-center gap-1 rounded-xl bg-[var(--color-primary)] hover:bg-[var(--color-secondary)] text-white text-xs font-bold px-3.5 h-10 transition"
                          >
                            Configurer
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* FAQ Accordéon */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 sm:p-8 space-y-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--color-primary)]">
            Questions fréquentes
          </h2>
          <p className="text-sm text-slate-600">
            Tout savoir avant d&apos;équiper votre commerce avec SenServices Technology.
          </p>
        </div>

        <div className="divide-y divide-slate-100">
          {faqItems.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="py-3">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-3 text-left font-bold text-sm sm:text-base text-slate-900 min-h-[44px] cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={cn(
                      "h-5 w-5 text-[var(--color-secondary)] shrink-0 transition-transform",
                      isOpen && "rotate-180"
                    )}
                  />
                </button>
                {isOpen && (
                  <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed pr-6">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
