"use client";

import { useCallback, useEffect, useState } from "react";
import { Save, UserPlus, CheckCircle2, AlertCircle } from "lucide-react";
import {
  fetchAllAdminUsers,
  saveSettings,
  toggleUserActive,
  upsertAdminUser,
} from "@/lib/data/store";
import type { AdminUser, SiteSettings, UserRole } from "@/types/pos";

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
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setStatus(null);
    try {
      await saveSettings(draft);
      await onSaved();
      setStatus({ type: "ok", msg: "Paramètres e-mails enregistrés dans Firestore." });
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
        <label className="block space-y-1 text-xs font-semibold text-slate-700 max-w-md">
          <span>E-mail de réception (commandes, devis, alertes &amp; copies client)</span>
          <input
            type="email"
            disabled={!canEdit}
            value={draft.emailFollowUp}
            onChange={(e) => setDraft({ ...draft, emailFollowUp: e.target.value })}
            className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
          />
        </label>
        <p className="text-xs text-slate-500">
          Les variables disponibles dans les modèles : <code>{"{{orderNumber}}"}</code>,{" "}
          <code>{"{{quoteNumber}}"}</code>, <code>{"{{docNumber}}"}</code>,{" "}
          <code>{"{{status}}"}</code>, <code>{"{{customerName}}"}</code>.
        </p>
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
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-accent)] text-white text-sm font-bold px-6 h-11 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? "Enregistrement..." : "Sauvegarder les modèles"}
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
