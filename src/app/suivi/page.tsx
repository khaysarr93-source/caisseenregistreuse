"use client";

import { useState } from "react";
import {
  Search,
  CheckCircle2,
  Clock,
  Truck,
  Wrench,
  XCircle,
  MessageCircle,
  AlertCircle,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { buildWhatsAppUrl, cn, formatDateFr, formatXof } from "@/lib/utils";
import type { OrderStatus } from "@/types/pos";

const STEPS: { status: OrderStatus; label: string; icon: typeof Clock }[] = [
  { status: "Nouveau", label: "Reçu", icon: Clock },
  { status: "En attente paiement", label: "Paiement", icon: Clock },
  { status: "Confirmé", label: "Confirmé", icon: CheckCircle2 },
  { status: "En installation", label: "Installation", icon: Wrench },
  { status: "Livré", label: "Livré", icon: Truck },
];

interface TrackingResult {
  type: "order" | "quote";
  number: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  totalXof: number;
  city?: string;
  country?: string;
  paymentMethod?: string;
  sectorLabel?: string;
  itemsCount: number;
  items: { title: string; quantity: number }[];
}

export default function SuiviPage() {
  const { settings } = useStore();
  const [code, setCode] = useState("");
  const [contact, setContact] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackingResult | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const url = `/api/tracking?code=${encodeURIComponent(code.trim())}&contact=${encodeURIComponent(contact.trim())}`;
      const res = await fetch(url);
      const data = (await res.json()) as {
        ok?: boolean;
        tracking?: TrackingResult;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.tracking) {
        throw new Error(data.error || "Dossier introuvable.");
      }
      setResult(data.tracking);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur de recherche.");
    } finally {
      setLoading(false);
    }
  };

  const activeStepIdx = result
    ? STEPS.findIndex((s) => s.status === result.status)
    : -1;

  return (
    <div className="max-w-3xl mx-auto px-3 sm:px-4 py-8 pb-24 md:pb-8 space-y-6">
      <div className="text-center space-y-2">
        <span className="inline-flex items-center rounded-full bg-[var(--color-secondary)]/10 text-[var(--color-secondary)] px-3 py-1 text-xs font-bold">
          Suivi en temps réel
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--color-primary)]">
          Suivre ma commande ou mon devis
        </h1>
        <p className="text-sm text-slate-600">
          Entrez votre numéro de dossier (<code>POS-2026-XXXX</code> ou{" "}
          <code>DEV-2026-XXXX</code>) ainsi que votre e-mail ou les 4 derniers chiffres
          de votre téléphone.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="N° dossier (ex: POS-2026-1234)"
            className="h-11 px-3.5 rounded-xl border border-slate-200 text-sm font-mono uppercase"
          />
          <input
            type="text"
            required
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="E-mail ou 4 derniers chiffres tél."
            className="h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full h-11 rounded-xl bg-[var(--color-primary)] hover:opacity-95 disabled:opacity-60 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Search className="h-4 w-4" />
          {loading ? "Recherche en cours..." : "Consulter le statut"}
        </button>

        {error && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 text-amber-900 p-3 text-xs space-y-2">
            <div className="flex items-start gap-2 font-medium">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            <a
              href={buildWhatsAppUrl(
                settings.whatsapp,
                `Bonjour SenServices Technology, je souhaite connaître le statut de mon dossier ${code || ""}.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-bold text-emerald-700 hover:underline"
            >
              <MessageCircle className="h-4 w-4" />
              Vérifier instantanément sur WhatsApp
            </a>
          </div>
        )}
      </form>

      {result && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase text-[var(--color-secondary)]">
                {result.type === "order" ? "Commande" : "Devis configurateur"}
              </span>
              <h2 className="text-xl font-extrabold text-[var(--color-primary)]">
                {result.number}
              </h2>
              <p className="text-xs text-slate-500">
                Créé le {formatDateFr(result.createdAt)} • Dernière mise à jour :{" "}
                {formatDateFr(result.updatedAt)}
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">Montant TTC</div>
              <div className="text-xl font-extrabold text-[var(--color-accent)]">
                {formatXof(result.totalXof)}
              </div>
            </div>
          </div>

          {result.status === "Annulé" ? (
            <div className="rounded-xl bg-red-50 border border-red-200 p-4 flex items-center gap-3 text-red-800 text-sm font-bold">
              <XCircle className="h-5 w-5 shrink-0" />
              <span>Ce dossier est annulé.</span>
            </div>
          ) : (
            <div className="grid grid-cols-5 gap-1 sm:gap-2 pt-2">
              {STEPS.map((step, i) => {
                const Icon = step.icon;
                const done = i <= activeStepIdx;
                return (
                  <div key={step.status} className="text-center space-y-1.5">
                    <div
                      className={cn(
                        "h-8 w-8 sm:h-10 sm:w-10 mx-auto rounded-full flex items-center justify-center border-2 transition",
                        done
                          ? "bg-[var(--color-secondary)] border-[var(--color-secondary)] text-white"
                          : "bg-slate-50 border-slate-200 text-slate-400"
                      )}
                    >
                      <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </div>
                    <div
                      className={cn(
                        "text-[9px] sm:text-xs font-bold leading-tight break-words",
                        done ? "text-[var(--color-primary)]" : "text-slate-400"
                      )}
                    >
                      {step.label}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="border-t border-slate-100 pt-4 space-y-2 text-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Détail des éléments ({result.itemsCount})
            </h3>
            <ul className="space-y-1 text-slate-700 text-xs sm:text-sm">
              {result.items.map((item, idx) => (
                <li key={idx}>
                  • <strong>{item.quantity}×</strong> {item.title}
                </li>
              ))}
            </ul>
          </div>

          <a
            href={buildWhatsAppUrl(
              settings.whatsapp,
              `Bonjour SenServices Technology, j'ai une question concernant mon dossier ${result.number} (statut : ${result.status}).`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm px-5 h-11"
          >
            <MessageCircle className="h-4 w-4" />
            Contacter l&apos;équipe sur WhatsApp
          </a>
        </div>
      )}
    </div>
  );
}
