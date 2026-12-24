"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { buildWhatsAppUrl, cn, formatXof } from "@/lib/utils";
import type { Order, PaymentMethod } from "@/types/pos";

const PAYMENT_METHODS: { id: PaymentMethod; desc: string }[] = [
  { id: "Wave", desc: "Paiement mobile instantané sans frais" },
  { id: "Orange Money", desc: "Validation rapide sur votre numéro" },
  { id: "Virement bancaire", desc: "Idéal entreprises & commandes pro" },
  { id: "Espèces", desc: "Règlement à la livraison / boutique Dakar" },
];

const COUNTRIES = ["Sénégal", "Côte d'Ivoire", "Bénin", "Guinée", "Autre"];

export default function PanierPage() {
  const {
    cart,
    cartSubtotalXof,
    updateCartQty,
    removeFromCart,
    clearCart,
    settings,
  } = useStore();

  const [fullName, setFullName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Dakar");
  const [country, setCountry] = useState("Sénégal");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Wave");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const payload = {
        customer: { fullName, company, phone, email, address },
        city,
        country,
        paymentMethod,
        notes,
        items: cart.map((item) => ({
          type: item.type,
          productId: item.productId,
          packId: item.packId,
          title: item.title,
          quantity: item.quantity,
          configItems: item.configDetails?.map((d) => ({
            productId: d.productId,
            quantity: d.quantity,
          })),
        })),
      };

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        order?: Order;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.order) {
        throw new Error(data.error || "Impossible de valider la commande.");
      }

      setConfirmedOrder(data.order);
      clearCart();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur réseau.");
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    const waText = `Bonjour SenServices Technology, je viens de passer la commande ${confirmedOrder.orderNumber} (${formatXof(confirmedOrder.totalXof)} via ${confirmedOrder.paymentMethod}). Merci pour le suivi !`;
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-10 text-center space-y-5">
          <div className="h-16 w-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
              Commande enregistrée
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-primary)] mt-1">
              Merci {confirmedOrder.customer.fullName} !
            </h1>
            <p className="text-sm text-slate-600 mt-2">
              Votre numéro de suivi unique est :{" "}
              <span className="font-extrabold text-[var(--color-accent)]">
                {confirmedOrder.orderNumber}
              </span>
            </p>
          </div>

          <div className="bg-slate-50 rounded-xl p-4 text-sm text-left space-y-1.5 border border-slate-100">
            <div className="flex justify-between">
              <span className="text-slate-500">Montant recalculé TTC</span>
              <span className="font-extrabold text-[var(--color-primary)]">
                {formatXof(confirmedOrder.totalXof)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Mode de paiement</span>
              <span className="font-semibold">{confirmedOrder.paymentMethod}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Zone de livraison</span>
              <span className="font-semibold">
                {confirmedOrder.city}, {confirmedOrder.country}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Suivi central</span>
              <span className="font-semibold break-all">{settings.emailFollowUp}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <a
              href={buildWhatsAppUrl(settings.whatsapp, waText)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm px-5 h-12"
            >
              <MessageCircle className="h-4 w-4" />
              Suivre sur WhatsApp
            </a>
            <Link
              href="/catalogue"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 text-slate-800 font-bold text-sm px-5 h-12 hover:bg-slate-50"
            >
              Continuer mes achats
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="h-16 w-16 rounded-2xl bg-white border border-slate-200 shadow-xs flex items-center justify-center mx-auto text-slate-400">
          <ShoppingBag className="h-8 w-8" />
        </div>
        <h1 className="text-2xl font-extrabold text-[var(--color-primary)]">
          Votre panier est vide
        </h1>
        <p className="text-sm text-slate-600">
          Découvrez nos packs clés en main ou composez votre solution sur mesure en FCFA.
        </p>
        <div className="flex flex-wrap gap-3 justify-center pt-2">
          <Link
            href="/configurateur"
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-accent)] text-white font-bold text-sm px-5 h-12"
          >
            Composer mon pack
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/catalogue"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white text-slate-800 font-bold text-sm px-5 h-12"
          >
            Voir le catalogue
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-4 py-6 space-y-6">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-primary)]">
        Mon panier &amp; validation de commande
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Liste des articles */}
        <div className="lg:col-span-7 space-y-3">
          {cart.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200/80 p-4 flex gap-3 sm:gap-4 shadow-xs"
            >
              <img
                src={item.imageUrl || "/images/hero-commerce.webp"}
                alt={item.title}
                className="h-20 w-24 rounded-xl object-cover shrink-0 bg-slate-100"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-secondary)]">
                      {item.type === "pack" ? "Pack configuré" : "Article"}
                    </span>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                      {item.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.id)}
                    aria-label="Supprimer"
                    className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {item.configDetails && item.configDetails.length > 0 && (
                  <ul className="mt-2 text-xs text-slate-500 space-y-0.5">
                    {item.configDetails.map((d) => (
                      <li key={`${item.id}-${d.productId}`}>
                        • {d.quantity}× {d.title}
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1 border border-slate-200 rounded-lg bg-slate-50 p-0.5">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.id, item.quantity - 1)}
                      className="h-8 w-8 rounded-md flex items-center justify-center hover:bg-white cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-7 text-center text-xs font-bold">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.id, item.quantity + 1)}
                      className="h-8 w-8 rounded-md flex items-center justify-center hover:bg-white cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <span className="text-base font-extrabold text-[var(--color-accent)]">
                    {formatXof(item.unitPriceXof * item.quantity)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Formulaire Checkout */}
        <form
          onSubmit={handleCheckout}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4"
        >
          <h2 className="text-lg font-extrabold text-[var(--color-primary)]">
            Vos coordonnées de livraison
          </h2>

          <div className="space-y-3">
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nom complet *"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Boutique / Entreprise (optionnel)"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Téléphone / WhatsApp *"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="E-mail *"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ville *"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
              />
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Quartier / Adresse précise"
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="pt-2 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Mode de paiement
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {PAYMENT_METHODS.map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setPaymentMethod(pm.id)}
                  className={cn(
                    "rounded-xl border-2 p-2.5 text-left transition cursor-pointer",
                    paymentMethod === pm.id
                      ? "border-[var(--color-secondary)] bg-[var(--color-secondary)]/5"
                      : "border-slate-200 hover:border-slate-300"
                  )}
                >
                  <div className="text-xs font-bold text-slate-900">{pm.id}</div>
                  <div className="text-[10px] text-slate-500 leading-tight mt-0.5">
                    {pm.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Instructions particulières (installation souhaitée, horaire...)"
            className="w-full p-3 rounded-xl border border-slate-200 text-sm"
          />

          <div className="border-t border-slate-200 pt-3 flex items-baseline justify-between">
            <span className="text-sm font-bold text-[var(--color-primary)]">
              Total estimatif TTC
            </span>
            <span className="text-xl font-extrabold text-[var(--color-accent)]">
              {formatXof(cartSubtotalXof)}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 leading-snug">
            Les prix unitaires et remises sont automatiquement vérifiés côté serveur avant
            enregistrement définitif.
          </p>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs p-3 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 rounded-xl bg-[var(--color-accent)] hover:opacity-95 disabled:opacity-60 text-white font-bold text-sm shadow-sm transition cursor-pointer"
          >
            {submitting ? "Validation en cours..." : "Valider ma commande"}
          </button>
        </form>
      </div>
    </div>
  );
}
