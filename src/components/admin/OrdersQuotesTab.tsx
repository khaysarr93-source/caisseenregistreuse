"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Download,
  FileDown,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Eye,
  X,
} from "lucide-react";
import { doc, updateDoc } from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb } from "@/lib/firebase/client";
import { fetchAdminOrders, fetchAdminQuotes } from "@/lib/data/store";
import { generateQuotePdf } from "@/lib/pdf/generateQuotePdf";
import { generateOrderPdf } from "@/lib/pdf/generateOrderPdf";
import { formatDateFr, formatXof } from "@/lib/utils";
import type { Order, OrderStatus, Quote, SiteSettings } from "@/types/pos";

const STATUSES: OrderStatus[] = [
  "Nouveau",
  "En attente paiement",
  "Confirmé",
  "En installation",
  "Livré",
  "Annulé",
];

export function OrdersQuotesTab({ settings }: { settings: SiteSettings }) {
  const [subTab, setSubTab] = useState<"orders" | "quotes">("orders");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [orders, setOrders] = useState<Order[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [detailQuote, setDetailQuote] = useState<Quote | null>(null);
  const [statusNote, setStatusNote] = useState("");
  const [localFallback, setLocalFallback] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [o, q] = await Promise.all([fetchAdminOrders(), fetchAdminQuotes()]);
      if (o.length > 0 || q.length > 0) {
        setOrders(o);
        setQuotes(q);
        setLocalFallback(false);
        return;
      }

      // En dev local avant FIREBASE_SERVICE_ACCOUNT_KEY, charger les dossiers de .local-data/
      const localRes = await fetch("/api/admin/local-records").catch(() => null);
      if (localRes?.ok) {
        const localData = (await localRes.json()) as {
          ok?: boolean;
          orders?: Order[];
          quotes?: Quote[];
        };
        if (localData.ok) {
          setOrders(localData.orders || []);
          setQuotes(localData.quotes || []);
          setLocalFallback(true);
          return;
        }
      }

      setOrders([]);
      setQuotes([]);
      setLocalFallback(false);
    } catch (err) {
      const localRes = await fetch("/api/admin/local-records").catch(() => null);
      if (localRes?.ok) {
        const localData = (await localRes.json()) as {
          ok?: boolean;
          orders?: Order[];
          quotes?: Quote[];
        };
        if (localData.ok) {
          setOrders(localData.orders || []);
          setQuotes(localData.quotes || []);
          setLocalFallback(true);
          return;
        }
      }
      setFeedback({
        type: "err",
        msg:
          err instanceof Error
            ? err.message
            : "Impossible de charger les commandes/devis (vérifiez les règles Firestore).",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleStatusChange = async (
    docType: "order" | "quote",
    docId: string,
    newStatus: OrderStatus,
    note?: string
  ) => {
    setFeedback(null);
    try {
      if (localFallback) {
        const patchRes = await fetch("/api/admin/local-records", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ docType, docId, status: newStatus }),
        });
        if (!patchRes.ok) throw new Error("Échec mise à jour locale.");
        setFeedback({
          type: "ok",
          msg: `Statut mis à jour (${newStatus}) dans le stockage local dev.`,
        });
        setStatusNote("");
        await loadData();
        return;
      }

      const auth = getFirebaseAuth();
      const token = await auth?.currentUser?.getIdToken();
      if (token) {
        const res = await fetch("/api/admin/status", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            docType,
            docId,
            status: newStatus,
            note,
            notifyClient: true,
          }),
        });
        if (res.ok) {
          setFeedback({
            type: "ok",
            msg: `Statut mis à jour (${newStatus}) et notification traitée.`,
          });
          setStatusNote("");
          await loadData();
          return;
        }
      }

      const db = getFirebaseDb();
      if (!db) throw new Error("Firestore non disponible.");
      await updateDoc(doc(db, docType === "order" ? "orders" : "quotes", docId), {
        status: newStatus,
        updatedAt: new Date().toISOString(),
      });
      setFeedback({
        type: "ok",
        msg: `Statut mis à jour (${newStatus}) dans Firestore.`,
      });
      await loadData();
    } catch (err) {
      setFeedback({
        type: "err",
        msg: err instanceof Error ? err.message : "Erreur de mise à jour.",
      });
    }
  };

  const exportCsv = () => {
    const isOrders = subTab === "orders";
    const rows = isOrders
      ? [
          ["Numero", "Date", "Client", "Telephone", "Email", "Ville", "Paiement", "Total FCFA", "Statut"],
          ...orders.map((o) => [
            o.orderNumber,
            o.createdAt,
            o.customer.fullName,
            o.customer.phone,
            o.customer.email,
            o.city,
            o.paymentMethod,
            String(o.totalXof),
            o.status,
          ]),
        ]
      : [
          ["Numero", "Date", "Secteur", "Client", "Telephone", "Email", "Canal", "Total FCFA", "Statut"],
          ...quotes.map((q) => [
            q.quoteNumber,
            q.createdAt,
            q.sectorLabel,
            q.customer.fullName,
            q.customer.phone,
            q.customer.email,
            q.channel,
            String(q.estimatedTotalXof),
            q.status,
          ]),
        ];

    const csv = rows
      .map((r) => r.map((cell) => `"${String(cell || "").replace(/"/g, '""')}"`).join(";"))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `senservices-${subTab}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredOrders = orders.filter(
    (o) => statusFilter === "all" || o.status === statusFilter
  );
  const filteredQuotes = quotes.filter(
    (q) => statusFilter === "all" || q.status === statusFilter
  );

  return (
    <div className="space-y-4">
      {localFallback && (
        <div className="rounded-xl bg-sky-50 border border-sky-200 px-3.5 py-2.5 text-xs font-semibold text-sky-900 flex items-center justify-between gap-2">
          <span>
            Mode <strong>Stockage local dev</strong> actif : affichage des commandes et devis
            de test enregistrés dans <code>.local-data/</code> (en attendant{" "}
            <code>FIREBASE_SERVICE_ACCOUNT_KEY</code> sur Vercel).
          </span>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl p-3 text-sm font-medium flex items-center gap-2 ${
            feedback.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setSubTab("orders")}
            className={`px-4 h-10 rounded-xl text-xs font-bold cursor-pointer ${
              subTab === "orders"
                ? "bg-[var(--color-primary)] text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            Commandes ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("quotes")}
            className={`px-4 h-10 rounded-xl text-xs font-bold cursor-pointer ${
              subTab === "quotes"
                ? "bg-[var(--color-primary)] text-white"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            Devis configurateur ({quotes.length})
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 text-xs bg-white"
          >
            <option value="all">Tous les statuts</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Actualiser
          </button>

          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 h-10 px-3 rounded-xl bg-[var(--color-secondary)] text-white text-xs font-bold cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 overflow-x-auto">
        {loading ? (
          <p className="py-10 text-center text-sm text-slate-500">Chargement...</p>
        ) : subTab === "orders" ? (
          filteredOrders.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              Aucune commande enregistrée pour ce filtre.
            </p>
          ) : (
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                  <th className="py-2 pr-3">N°</th>
                  <th className="py-2 pr-3">Client</th>
                  <th className="py-2 pr-3">Ville / Paiement</th>
                  <th className="py-2 pr-3">Total FCFA</th>
                  <th className="py-2 pr-3">Statut</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 pr-3 font-bold text-[var(--color-primary)] whitespace-nowrap">
                      {o.orderNumber}
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-slate-900">
                        {o.customer.fullName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {o.customer.phone} • {o.customer.email}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-xs">
                      <div>{o.city}</div>
                      <div className="text-slate-500">{o.paymentMethod}</div>
                    </td>
                    <td className="py-3 pr-3 font-extrabold text-[var(--color-accent)] whitespace-nowrap">
                      {formatXof(o.totalXof)}
                    </td>
                    <td className="py-3 pr-3">
                      <select
                        value={o.status}
                        onChange={(e) =>
                          void handleStatusChange(
                            "order",
                            o.id,
                            e.target.value as OrderStatus
                          )
                        }
                        className="h-9 px-2 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setDetailOrder(o)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 hover:border-[var(--color-secondary)] px-2 h-8 text-xs font-bold mr-1 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => generateOrderPdf(o, settings)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 hover:border-[var(--color-primary)] px-2.5 h-8 text-xs font-bold cursor-pointer"
                      >
                        <FileDown className="h-3.5 w-3.5" />
                        PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )
        ) : filteredQuotes.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            Aucun devis enregistré pour ce filtre.
          </p>
        ) : (
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <th className="py-2 pr-3">N°</th>
                <th className="py-2 pr-3">Prospect</th>
                <th className="py-2 pr-3">Secteur / Canal</th>
                <th className="py-2 pr-3">Total FCFA</th>
                <th className="py-2 pr-3">Statut</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredQuotes.map((q) => (
                <tr key={q.id}>
                  <td className="py-3 pr-3 font-bold text-[var(--color-primary)] whitespace-nowrap">
                    {q.quoteNumber}
                  </td>
                  <td className="py-3 pr-3">
                    <div className="font-semibold text-slate-900">
                      {q.customer.fullName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {q.customer.phone} {q.customer.email ? `• ${q.customer.email}` : ""}
                    </div>
                  </td>
                  <td className="py-3 pr-3 text-xs">
                    <div>{q.sectorLabel}</div>
                    <div className="text-slate-500 uppercase">{q.channel}</div>
                  </td>
                  <td className="py-3 pr-3 font-extrabold text-[var(--color-accent)] whitespace-nowrap">
                    {formatXof(q.estimatedTotalXof)}
                  </td>
                  <td className="py-3 pr-3">
                    <select
                      value={q.status}
                      onChange={(e) =>
                        void handleStatusChange(
                          "quote",
                          q.id,
                          e.target.value as OrderStatus
                        )
                      }
                      className="h-9 px-2 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setDetailQuote(q)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 hover:border-[var(--color-secondary)] px-2 h-8 text-xs font-bold mr-1 cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => generateQuotePdf(q, settings)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 hover:border-[var(--color-primary)] px-2.5 h-8 text-xs font-bold cursor-pointer"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modale détail Commande */}
      {detailOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setDetailOrder(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="font-extrabold text-[var(--color-primary)]">
                Commande {detailOrder.orderNumber}
              </h4>
              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                className="cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="text-xs grid grid-cols-2 gap-2 bg-slate-50 rounded-xl p-3">
              <div><strong>Client :</strong> {detailOrder.customer.fullName}</div>
              <div><strong>Tél :</strong> {detailOrder.customer.phone}</div>
              <div><strong>E-mail :</strong> {detailOrder.customer.email}</div>
              <div><strong>Paiement :</strong> {detailOrder.paymentMethod}</div>
              <div><strong>Ville :</strong> {detailOrder.city}, {detailOrder.country}</div>
              <div><strong>Date :</strong> {formatDateFr(detailOrder.createdAt)}</div>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {detailOrder.items.map((item, i) => (
                <div key={i} className="py-2 flex justify-between gap-2">
                  <span>{item.quantity}× {item.title}</span>
                  <strong className="whitespace-nowrap">{formatXof(item.lineTotalXof)}</strong>
                </div>
              ))}
            </div>
            <div className="text-right font-extrabold text-lg text-[var(--color-accent)]">
              Total : {formatXof(detailOrder.totalXof)}
            </div>
            {detailOrder.notes && (
              <p className="text-xs bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                <strong>Note client :</strong> {detailOrder.notes}
              </p>
            )}
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <input
                type="text"
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="Note optionnelle envoyée au client lors d'un changement de statut..."
                className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs"
              />
              <div className="flex justify-between gap-2">
                <button
                  type="button"
                  onClick={() => generateOrderPdf(detailOrder, settings)}
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[var(--color-primary)] text-white text-xs font-bold cursor-pointer"
                >
                  <FileDown className="h-4 w-4" />
                  Télécharger Proforma PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleStatusChange(
                      "order",
                      detailOrder.id,
                      detailOrder.status,
                      statusNote
                    )
                  }
                  className="h-10 px-4 rounded-xl bg-[var(--color-accent)] text-white text-xs font-bold cursor-pointer"
                >
                  Envoyer note au client
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modale détail Devis */}
      {detailQuote && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setDetailQuote(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="font-extrabold text-[var(--color-primary)]">
                Devis {detailQuote.quoteNumber}
              </h4>
              <button
                type="button"
                onClick={() => setDetailQuote(null)}
                className="cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="text-xs grid grid-cols-2 gap-2 bg-slate-50 rounded-xl p-3">
              <div><strong>Prospect :</strong> {detailQuote.customer.fullName}</div>
              <div><strong>Secteur :</strong> {detailQuote.sectorLabel}</div>
              <div><strong>Tél :</strong> {detailQuote.customer.phone || "—"}</div>
              <div><strong>E-mail :</strong> {detailQuote.customer.email || "—"}</div>
              <div><strong>Canal :</strong> {detailQuote.channel}</div>
              <div><strong>Date :</strong> {formatDateFr(detailQuote.createdAt)}</div>
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {detailQuote.config.map((line, i) => (
                <div key={i} className="py-2 flex justify-between gap-2">
                  <span>{line.quantity}× {line.title}</span>
                  <strong className="whitespace-nowrap">{formatXof(line.lineTotalXof)}</strong>
                </div>
              ))}
            </div>
            <div className="text-right font-extrabold text-lg text-[var(--color-accent)]">
              Total estimatif : {formatXof(detailQuote.estimatedTotalXof)}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => generateQuotePdf(detailQuote, settings)}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[var(--color-primary)] text-white text-xs font-bold cursor-pointer"
              >
                <FileDown className="h-4 w-4" />
                Télécharger Devis PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
