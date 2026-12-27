"use client";

import { useCallback, useEffect, useState } from "react";
import { Save, UserPlus, CheckCircle2, AlertCircle, Upload, Smartphone, Send } from "lucide-react";
import { getFirebaseAuth } from "@/lib/firebase/client";
import {
  fetchAllAdminUsers,
  saveSettings,
  toggleUserActive,
  upsertAdminUser,
} from "@/lib/data/store";
import {
  compressImageToDataUrl,
  estimateJsonBytes,
  FIRESTORE_DOC_SAFE_LIMIT_BYTES,
  formatKb,
} from "@/lib/media/compressImageToDataUrl";
import type { AdminUser, PaymentConfig, SiteSettings, UserRole } from "@/types/pos";

const EMPTY_PAYMENT_CONFIG: PaymentConfig = {
  wavePhone: "77 595 04 46",
  wavePaymentUrl: "",
  waveQrImageUrl: "",
  orangeMoneyPhone: "77 595 04 46",
  orangeMoneyMerchantCode: "",
  orangeMoneyQrImageUrl: "",
  bankDetails: "",
  cashNote:
    "Règlement en espèces possible à la livraison ou lors de l'installation sur site au Sénégal.",
};

export function EmailsTab({
  settings,
  onSaved,
  canEdit,
}: {
  settings: SiteSettings;
  onSaved: () => Promise<void>;
  canEdit: boolean;
}) {
  const [draft, setDraft] = useState<SiteSettings>(() =>
    structuredClone(settings)
  );

  useEffect(() => {
    setDraft(structuredClone(settings));
  }, [settings]);
  const [saving, setSaving] = useState(false);
  const [uploadingQr, setUploadingQr] = useState<"wave" | "om" | null>(null);
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [testingEmail, setTestingEmail] = useState(false);
  const [testResult, setTestResult] = useState<{
    type: "ok" | "err";
    msg: string;
  } | null>(null);

  const handleTestEmail = async () => {
    setTestingEmail(true);
    setTestResult(null);
    try {
      const auth = getFirebaseAuth();
      const user = auth?.currentUser;
      if (!user) {
        throw new Error("Session administrateur requise pour tester l'envoi SMTP.");
      }
      const token = await user.getIdToken();
      const res = await fetch("/api/admin/test-email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ to: draft.emailFollowUp }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        email?: {
          sent?: boolean;
          provider?: string;
          error?: string;
          meta?: {
            host?: string;
            port?: number;
            secure?: boolean;
            fallbackUsed?: boolean;
          };
        };
      };
      const meta = data.email?.meta;
      const metaLabel = meta?.host
        ? ` (${meta.host}:${meta.port}${meta.fallbackUsed ? " via repli STARTTLS" : ""})`
        : "";
      if (!res.ok || !data.ok) {
        throw new Error(
          `${data.email?.error || data.error || "Échec d'envoi SMTP."}${metaLabel}`
        );
      }
      setTestResult({
        type: "ok",
        msg: `E-mail de test envoyé à ${draft.emailFollowUp} via ${data.email?.provider?.toUpperCase() || "SMTP"}${metaLabel}. Vérifiez votre boîte de réception ainsi que le dossier Spam / Courrier indésirable.`,
      });
    } catch (err) {
      setTestResult({
        type: "err",
        msg: err instanceof Error ? err.message : "Erreur lors du test SMTP.",
      });
    } finally {
      setTestingEmail(false);
    }
  };

  const paymentDraft: PaymentConfig = {
    ...EMPTY_PAYMENT_CONFIG,
    ...(draft.paymentConfig || {}),
  };

  const updatePayment = (patch: Partial<PaymentConfig>) => {
    setDraft((prev) => ({
      ...prev,
      paymentConfig: {
        ...EMPTY_PAYMENT_CONFIG,
        ...(prev.paymentConfig || {}),
        ...patch,
      },
    }));
  };

  const handleUploadQr = async (kind: "wave" | "om", file: File) => {
    setUploadingQr(kind);
    setStatus(null);
    try {
      const res = await compressImageToDataUrl(file, {
        maxWidth: 360,
        maxHeight: 360,
        maxBytes: 45 * 1024,
        preserveAlpha: true,
      });
      if (kind === "wave") {
        updatePayment({ waveQrImageUrl: res.dataUrl });
      } else {
        updatePayment({ orangeMoneyQrImageUrl: res.dataUrl });
      }
      setStatus({
        type: "ok",
        msg: `QR Code ${kind === "wave" ? "Wave" : "Orange Money"} compressé (${formatKb(res.bytes)}) — cliquez sur « Sauvegarder » pour enregistrer dans Firestore.`,
      });
    } catch (err) {
      setStatus({
        type: "err",
        msg: err instanceof Error ? err.message : "Échec import QR Code.",
      });
    } finally {
      setUploadingQr(null);
    }
  };

  const settingsBytes = estimateJsonBytes(draft);
  const isTooLarge = settingsBytes > FIRESTORE_DOC_SAFE_LIMIT_BYTES;

  const handleSave = async () => {
    if (isTooLarge) {
      setStatus({
        type: "err",
        msg: `Le document settings/global dépasse ${formatKb(FIRESTORE_DOC_SAFE_LIMIT_BYTES)} (${formatKb(settingsBytes)}). Réduisez le poids des images.`,
      });
      return;
    }
    setSaving(true);
    setStatus(null);
    try {
      await saveSettings(draft);
      await onSaved();
      setStatus({
        type: "ok",
        msg: `Paramètres e-mails et paiements enregistrés dans Firestore (${formatKb(settingsBytes)}).`,
      });
    } catch (err) {
      setStatus({
        type: "err",
        msg: err instanceof Error ? err.message : "Erreur d'enregistrement.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {status && (
        <div
          className={`rounded-xl p-3 text-sm font-medium flex items-center gap-2 ${
            status.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {status.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          <span>{status.msg}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <h3 className="text-base font-extrabold text-[var(--color-primary)]">
          Adresse de suivi central
        </h3>
        <div className="flex flex-wrap items-end gap-3">
          <label className="block space-y-1 text-xs font-semibold text-slate-700 flex-1 min-w-[240px] max-w-md">
            <span>E-mail de réception (commandes, devis, alertes &amp; copies client)</span>
            <input
              type="email"
              disabled={!canEdit}
              value={draft.emailFollowUp}
              onChange={(e) => setDraft({ ...draft, emailFollowUp: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
          </label>
          <button
            type="button"
            onClick={() => void handleTestEmail()}
            disabled={testingEmail}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-secondary)] hover:opacity-95 disabled:opacity-60 text-white text-xs font-bold px-4 h-10 cursor-pointer shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
            {testingEmail ? "Test en cours..." : "Envoyer un e-mail de test"}
          </button>
        </div>
        {testResult && (
          <div
            className={`rounded-xl p-3 text-xs font-medium flex items-start gap-2 ${
              testResult.type === "ok"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-red-50 text-red-700 border border-red-200"
            }`}
          >
            {testResult.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            )}
            <span className="break-words">{testResult.msg}</span>
          </div>
        )}
        <p className="text-xs text-slate-500">
          Les variables disponibles dans les modèles : <code>{"{{orderNumber}}"}</code>,{" "}
          <code>{"{{quoteNumber}}"}</code>, <code>{"{{docNumber}}"}</code>,{" "}
          <code>{"{{status}}"}</code>, <code>{"{{customerName}}"}</code>.
        </p>
      </div>

      {/* Moyens de paiement : Wave, Orange Money, Virement, Espèces */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
        <div className="flex items-center gap-2">
          <Smartphone className="h-5 w-5 text-[var(--color-secondary)]" />
          <div>
            <h3 className="text-base font-extrabold text-[var(--color-primary)]">
              Moyens de paiement (Wave, Orange Money, Virement &amp; Espèces)
            </h3>
            <p className="text-xs text-slate-500">
              Affichés automatiquement au client juste après la validation de sa commande
              (QR Codes stockés directement dans Firestore, sans Storage).
            </p>
          </div>
        </div>

        {/* Wave */}
        <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4 space-y-3">
          <div className="text-xs font-extrabold uppercase tracking-wider text-sky-900">
            Wave Business
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>Numéro Wave</span>
              <input
                type="text"
                disabled={!canEdit}
                value={paymentDraft.wavePhone}
                onChange={(e) => updatePayment({ wavePhone: e.target.value })}
                placeholder="ex: 77 595 04 46"
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>Lien marchand Wave (optionnel)</span>
              <input
                type="url"
                disabled={!canEdit}
                value={paymentDraft.wavePaymentUrl}
                onChange={(e) => updatePayment({ wavePaymentUrl: e.target.value })}
                placeholder="https://pay.wave.com/m/..."
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {paymentDraft.waveQrImageUrl && (
              <img
                src={paymentDraft.waveQrImageUrl}
                alt="QR Wave"
                className="h-16 w-16 rounded-lg border border-slate-200 bg-white object-contain"
              />
            )}
            {canEdit && (
              <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                {uploadingQr === "wave"
                  ? "Compression..."
                  : "Importer QR Code Wave (Firestore)"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadQr("wave", f);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
            {canEdit && paymentDraft.waveQrImageUrl && (
              <button
                type="button"
                onClick={() => updatePayment({ waveQrImageUrl: "" })}
                className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
              >
                Retirer QR
              </button>
            )}
          </div>
        </div>

        {/* Orange Money */}
        <div className="rounded-xl border border-orange-200 bg-orange-50/60 p-4 space-y-3">
          <div className="text-xs font-extrabold uppercase tracking-wider text-orange-900">
            Orange Money / Max it
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>Numéro Orange Money</span>
              <input
                type="text"
                disabled={!canEdit}
                value={paymentDraft.orangeMoneyPhone}
                onChange={(e) => updatePayment({ orangeMoneyPhone: e.target.value })}
                placeholder="ex: 77 595 04 46"
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
              />
            </label>
            <label className="space-y-1 text-xs font-semibold text-slate-700">
              <span>Code marchand (optionnel)</span>
              <input
                type="text"
                disabled={!canEdit}
                value={paymentDraft.orangeMoneyMerchantCode}
                onChange={(e) =>
                  updatePayment({ orangeMoneyMerchantCode: e.target.value })
                }
                placeholder="ex: 123456"
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {paymentDraft.orangeMoneyQrImageUrl && (
              <img
                src={paymentDraft.orangeMoneyQrImageUrl}
                alt="QR Orange Money"
                className="h-16 w-16 rounded-lg border border-slate-200 bg-white object-contain"
              />
            )}
            {canEdit && (
              <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                {uploadingQr === "om"
                  ? "Compression..."
                  : "Importer QR Code Orange Money (Firestore)"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadQr("om", f);
                    e.target.value = "";
                  }}
                />
              </label>
            )}
            {canEdit && paymentDraft.orangeMoneyQrImageUrl && (
              <button
                type="button"
                onClick={() => updatePayment({ orangeMoneyQrImageUrl: "" })}
                className="text-xs font-semibold text-red-600 hover:underline cursor-pointer"
              >
                Retirer QR
              </button>
            )}
          </div>
        </div>

        {/* Virement & Espèces */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="space-y-1 text-xs font-semibold text-slate-700">
            <span>Coordonnées bancaires (RIB / IBAN virement)</span>
            <textarea
              rows={3}
              disabled={!canEdit}
              value={paymentDraft.bankDetails}
              onChange={(e) => updatePayment({ bankDetails: e.target.value })}
              placeholder="Banque, titulaire, IBAN / RIB..."
              className="w-full p-3 rounded-lg border border-slate-200 text-xs font-mono"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700">
            <span>Message paiement en espèces</span>
            <textarea
              rows={3}
              disabled={!canEdit}
              value={paymentDraft.cashNote}
              onChange={(e) => updatePayment({ cashNote: e.target.value })}
              className="w-full p-3 rounded-lg border border-slate-200 text-xs"
            />
          </label>
        </div>
      </div>

      {(
        [
          ["orderConfirmation", "Modèle : Confirmation de commande"],
          ["quoteRequest", "Modèle : Devis configurateur"],
          ["statusUpdate", "Modèle : Changement de statut"],
        ] as const
      ).map(([key, title]) => (
        <div
          key={key}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
        >
          <h4 className="text-sm font-extrabold text-[var(--color-primary)]">
            {title}
          </h4>
          <input
            type="text"
            disabled={!canEdit}
            value={draft.emailTemplates[key].subject}
            onChange={(e) =>
              setDraft({
                ...draft,
                emailTemplates: {
                  ...draft.emailTemplates,
                  [key]: { ...draft.emailTemplates[key], subject: e.target.value },
                },
              })
            }
            placeholder="Objet de l'e-mail"
            className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
          />
          <textarea
            rows={2}
            disabled={!canEdit}
            value={draft.emailTemplates[key].intro}
            onChange={(e) =>
              setDraft({
                ...draft,
                emailTemplates: {
                  ...draft.emailTemplates,
                  [key]: { ...draft.emailTemplates[key], intro: e.target.value },
                },
              })
            }
            placeholder="Texte d'introduction"
            className="w-full p-3 rounded-lg border border-slate-200 text-sm"
          />
          <textarea
            rows={2}
            disabled={!canEdit}
            value={draft.emailTemplates[key].footer}
            onChange={(e) =>
              setDraft({
                ...draft,
                emailTemplates: {
                  ...draft.emailTemplates,
                  [key]: { ...draft.emailTemplates[key], footer: e.target.value },
                },
              })
            }
            placeholder="Pied de page"
            className="w-full p-3 rounded-lg border border-slate-200 text-sm"
          />
          {/* Aperçu rendu e-mail */}
          <div className="rounded-xl border border-slate-200 overflow-hidden text-xs">
            <div
              className="px-4 py-2 text-white font-bold"
              style={{ backgroundColor: draft.colors.primary }}
            >
              {draft.emailTemplates[key].subject
                .replace("{{orderNumber}}", "POS-2026-0042")
                .replace("{{quoteNumber}}", "DEV-2026-0018")
                .replace("{{docNumber}}", "POS-2026-0042")
                .replace("{{status}}", "Confirmé")}
            </div>
            <div className="p-3 bg-slate-50 space-y-2 text-slate-700">
              <p>{draft.emailTemplates[key].intro}</p>
              <p className="text-[11px] text-slate-500 border-t border-slate-200 pt-2">
                {draft.emailTemplates[key].footer}
              </p>
            </div>
          </div>
        </div>
      ))}

      {canEdit && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span
            className={`text-xs font-semibold px-3 py-1.5 rounded-full border ${
              isTooLarge
                ? "bg-red-50 text-red-700 border-red-200"
                : "bg-slate-50 text-slate-600 border-slate-200"
            }`}
          >
            Poids Firestore : <strong>{formatKb(settingsBytes)}</strong> /{" "}
            {formatKb(FIRESTORE_DOC_SAFE_LIMIT_BYTES)}
          </span>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || isTooLarge}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-accent)] disabled:opacity-60 text-white text-sm font-bold px-6 h-11 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? "Enregistrement..." : "Sauvegarder paiements & e-mails"}
          </button>
        </div>
      )}
    </div>
  );
}

export function UsersTab({ canEdit }: { canEdit: boolean }) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [uid, setUid] = useState("");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<UserRole>("commercial");
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const loadUsers = useCallback(async () => {
    try {
      setUsers(await fetchAllAdminUsers());
    } catch {
      // ignore if restricted
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    try {
      await upsertAdminUser({ uid: uid.trim(), email: email.trim(), displayName: displayName.trim(), role, isActive: true });
      setUid("");
      setEmail("");
      setDisplayName("");
      await loadUsers();
      setStatus({ type: "ok", msg: "Rôle utilisateur enregistré dans Firestore." });
    } catch (err) {
      setStatus({
        type: "err",
        msg: err instanceof Error ? err.message : "Erreur utilisateur.",
      });
    }
  };

  return (
    <div className="space-y-6">
      {status && (
        <div
          className={`rounded-xl p-3 text-sm font-medium flex items-center gap-2 ${
            status.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {status.type === "ok" ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          <span>{status.msg}</span>
        </div>
      )}

      {canEdit && (
        <form
          onSubmit={handleAdd}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
        >
          <h3 className="text-base font-extrabold text-[var(--color-primary)]">
            Attribuer un rôle à un utilisateur Firebase Auth
          </h3>
          <p className="text-xs text-slate-500">
            Créez d&apos;abord le compte dans Firebase Console → Authentication, puis collez
            son UID ci-dessous pour activer ses permissions.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={uid}
              onChange={(e) => setUid(e.target.value)}
              placeholder="UID Firebase Auth"
              className="h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Nom complet"
              className="h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="E-mail"
              className="h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white"
            >
              <option value="super_admin">Super Admin</option>
              <option value="commercial">Commercial / Devis</option>
              <option value="technicien">Technicien</option>
            </select>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-primary)] text-white text-xs font-bold px-4 h-10 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            Ajouter / Mettre à jour
          </button>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-5 overflow-x-auto">
        <h3 className="text-base font-extrabold text-[var(--color-primary)] mb-3">
          Équipe enregistrée ({users.length})
        </h3>
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
              <th className="py-2 pr-3">Nom</th>
              <th className="py-2 pr-3">E-mail</th>
              <th className="py-2 pr-3">Rôle</th>
              <th className="py-2">Statut</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.uid}>
                <td className="py-2.5 pr-3 font-semibold">{u.displayName}</td>
                <td className="py-2.5 pr-3 text-slate-600">{u.email}</td>
                <td className="py-2.5 pr-3">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-[var(--color-primary)]">
                    {u.role}
                  </span>
                </td>
                <td className="py-2.5">
                  {canEdit ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await toggleUserActive(u.uid, !u.isActive);
                        await loadUsers();
                      }}
                      className={`text-xs font-bold px-2.5 py-1 rounded-full cursor-pointer ${
                        u.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {u.isActive ? "Actif" : "Suspendu"}
                    </button>
                  ) : (
                    <span className="text-xs">{u.isActive ? "Actif" : "Suspendu"}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
