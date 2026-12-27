"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { buildWhatsAppUrl, cn, formatXof } from "@/lib/utils";
import { ProductCard } from "@/components/home/ProductCard";

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const { products, categories, settings, addToCart } = useStore();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  const product = products.find((p) => p.slug === params?.slug);

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-[var(--color-primary)]">
          Produit introuvable
        </h1>
        <p className="text-sm text-slate-600">
          Cet article n&apos;est plus disponible dans notre catalogue actif.
        </p>
        <Link
          href="/catalogue"
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-primary)] text-white px-5 py-3 text-sm font-bold"
        >
          <ArrowLeft className="h-4 w-4" />
          Retour au catalogue
        </Link>
      </div>
    );
  }

  const category = categories.find((c) => c.id === product.categoryId);
  const related = products
    .filter((p) => p.id !== product.id && p.categoryId === product.categoryId && p.isActive)
    .slice(0, 4);

  const handleAdd = () => {
    addToCart({
      id: `product-${product.id}`,
      type: "product",
      productId: product.id,
      title: product.title,
      unitPriceXof: product.priceXof,
      quantity: qty,
      imageUrl: product.images[0],
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1800);
  };

  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsapp,
    `Bonjour SenServices Technology, je souhaite commander / avoir des infos sur : ${product.title} (${formatXof(product.priceXof)}).`
  );

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-4 py-6 space-y-8">
      <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
        <Link href="/" className="hover:text-[var(--color-secondary)]">
          Accueil
        </Link>
        <span>/</span>
        <Link href="/catalogue" className="hover:text-[var(--color-secondary)]">
          Catalogue
        </Link>
        {category && (
          <>
            <span>/</span>
            <Link
              href={`/catalogue?categorie=${category.slug}`}
              className="hover:text-[var(--color-secondary)]"
            >
              {category.name}
            </Link>
          </>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-8 shadow-xs">
        <div className="lg:col-span-6 space-y-3">
          <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100 border border-slate-100">
            <img
              src={product.images[activeImageIdx] || product.images[0] || "/images/hero-commerce.webp"}
              alt={product.title}
              className="w-full h-full object-cover"
            />
            {product.badge && (
              <span
                className={cn(
                  "absolute top-3 left-3 rounded-full text-xs font-bold px-3 py-1 text-white",
                  product.badge === "Nouveau" && "bg-[var(--color-secondary)]",
                  product.badge === "Populaire" && "bg-[var(--color-accent)]",
                  product.badge === "Sur devis" && "bg-[var(--color-primary)]"
                )}
              >
                {product.badge}
              </span>
            )}
          </div>

          {product.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {product.images.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={cn(
                    "h-16 w-20 rounded-xl overflow-hidden border-2 shrink-0 transition cursor-pointer",
                    idx === activeImageIdx
                      ? "border-[var(--color-secondary)] shadow-xs"
                      : "border-slate-200 opacity-75 hover:opacity-100"
                  )}
                >
                  <img src={imgUrl} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 flex flex-col">
          {category && (
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-secondary)]">
              {category.name}
            </span>
          )}
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-[var(--color-primary)] leading-tight">
            {product.title}
          </h1>

          <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
            {product.shortDescription}
          </p>

          <div className="mt-5 flex items-baseline gap-2 flex-wrap">
            <span className="text-3xl font-extrabold text-[var(--color-accent)]">
              {formatXof(product.priceXof)}
            </span>
            {product.priceSuffix && (
              <span className="text-sm font-bold text-slate-500">
                {product.priceSuffix}
              </span>
            )}
            <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
              {product.stock > 0 ? `${product.stock} en stock` : "Sur commande"}
            </span>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <div className="inline-flex items-center border border-slate-200 rounded-xl h-12 bg-slate-50 w-fit">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="w-11 h-full font-bold text-slate-700 hover:bg-slate-100 rounded-l-xl cursor-pointer"
              >
                −
              </button>
              <span className="w-10 text-center text-sm font-bold">{qty}</span>
              <button
                type="button"
                onClick={() => setQty((q) => q + 1)}
                className="w-11 h-full font-bold text-slate-700 hover:bg-slate-100 rounded-r-xl cursor-pointer"
              >
                +
              </button>
            </div>

            <button
              type="button"
              onClick={handleAdd}
              className={cn(
                "flex-1 inline-flex items-center justify-center gap-2 rounded-xl h-12 px-5 text-sm font-bold text-white transition cursor-pointer",
                added
                  ? "bg-emerald-600"
                  : "bg-[var(--color-accent)] hover:opacity-95"
              )}
            >
              {added ? (
                <>
                  <Check className="h-5 w-5" />
                  Ajouté au panier
                </>
              ) : (
                <>
                  <ShoppingCart className="h-5 w-5" />
                  Ajouter au panier
                </>
              )}
            </button>
          </div>

          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl h-11 px-4 border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs sm:text-sm font-bold hover:bg-emerald-100 transition"
            >
              <MessageCircle className="h-4 w-4" />
              Commander par WhatsApp
            </a>
            <Link
              href={
                product.configuratorType === "terminal"
                  ? `/configurateur?terminal=${product.id}`
                  : product.configuratorType === "software"
                    ? `/configurateur?logiciel=${product.id}`
                    : "/configurateur"
              }
              className="inline-flex items-center justify-center gap-2 rounded-xl h-11 px-4 border border-slate-200 text-slate-800 text-xs sm:text-sm font-bold hover:border-[var(--color-secondary)] transition"
            >
              <SlidersHorizontal className="h-4 w-4 text-[var(--color-secondary)]" />
              {product.configuratorType === "software"
                ? "Configurer avec ce logiciel"
                : "Inclure dans un pack"}
            </Link>
            {product.officialUrl && (
              <a
                href={product.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="sm:col-span-2 inline-flex items-center justify-center gap-2 rounded-xl h-11 px-4 border border-[var(--color-secondary)]/40 bg-[var(--color-secondary)]/5 text-[var(--color-secondary)] text-xs sm:text-sm font-bold hover:bg-[var(--color-secondary)]/10 transition"
              >
                <ExternalLink className="h-4 w-4" />
                Visiter le site officiel
              </a>
            )}
          </div>

          {product.compatibilities && product.compatibilities.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase text-slate-400 mr-1">
                Compatibilités :
              </span>
              {product.compatibilities.slice(0, 6).map((tag) => (
                <span
                  key={tag}
                  className="text-[11px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full"
                >
                  {tag.startsWith("term:") ? "Terminal certifié" : tag.toUpperCase()}
                </span>
              ))}
            </div>
          )}

          {/* Fiche technique */}
          <div className="mt-6 pt-6 border-t border-slate-100">
            <h2 className="text-sm font-bold text-[var(--color-primary)] mb-3 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--color-secondary)]" />
              Caractéristiques techniques
            </h2>
            <dl className="divide-y divide-slate-100 text-sm">
              {Object.entries(product.specs || {}).map(([key, value]) => (
                <div
                  key={key}
                  className="py-2 flex items-start justify-between gap-4"
                >
                  <dt className="text-slate-500 font-medium">{key}</dt>
                  <dd className="text-slate-900 font-semibold text-right">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      {/* Présentation détaillée / Ce que fait ce logiciel */}
      {(product.longDescription || (product.features && product.features.length > 0)) && (
        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-8 shadow-xs space-y-5">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-secondary)]">
              {product.configuratorType === "software"
                ? "Fonctionnalités & usages"
                : "Présentation détaillée"}
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[var(--color-primary)] mt-1">
              {product.configuratorType === "software"
                ? "Ce que fait ce logiciel au quotidien"
                : "Détails du produit"}
            </h2>
          </div>

          {product.longDescription && (
            <p className="text-sm sm:text-base text-slate-700 leading-relaxed max-w-4xl">
              {product.longDescription}
            </p>
          )}

          {product.features && product.features.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              {product.features.map((feat, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-slate-50 border border-slate-100 p-3.5 flex items-start gap-2.5 text-sm text-slate-800"
                >
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                  <span className="leading-snug">{feat}</span>
                </div>
              ))}
            </div>
          )}

          {product.pricingTiers && product.pricingTiers.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <h3 className="text-base sm:text-lg font-extrabold text-[var(--color-primary)]">
                Formules &amp; tarifs officiels
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {product.pricingTiers.map((tier) => (
                  <div
                    key={tier.name}
                    className={cn(
                      "rounded-2xl border p-4 flex flex-col gap-2 bg-white",
                      tier.highlight
                        ? "border-[var(--color-secondary)] ring-1 ring-[var(--color-secondary)]/20 bg-[var(--color-secondary)]/[0.02]"
                        : "border-slate-200"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-[var(--color-primary)]">
                        {tier.name}
                      </span>
                      {tier.highlight && (
                        <span className="rounded-full bg-[var(--color-secondary)] text-white text-[10px] font-bold px-2 py-0.5 shrink-0">
                          Recommandé
                        </span>
                      )}
                    </div>
                    <div className="text-base font-extrabold text-[var(--color-accent)]">
                      {tier.priceLabel}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {tier.summary}
                    </p>
                  </div>
                ))}
              </div>
              {product.officialUrl && (
                <div>
                  <a
                    href={product.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[var(--color-secondary)] hover:underline"
                  >
                    Consulter tous les détails sur le site officiel
                    <ExternalLink className="h-4 w-4" />
                  </a>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {related.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-extrabold text-[var(--color-primary)]">
            Dans la même catégorie
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
