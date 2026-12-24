"use client";

import { useEffect, useState } from "react";
import { Save, Upload, Plus, Trash2, CheckCircle2, AlertCircle } from "lucide-react";
import { saveSettings } from "@/lib/data/store";
import {
  compressImageToDataUrl,
  estimateJsonBytes,
  FIRESTORE_DOC_SAFE_LIMIT_BYTES,
  formatKb,
} from "@/lib/media/compressImageToDataUrl";
import type { HeroSlide, SiteSettings } from "@/types/pos";

export function AppearanceTab({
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
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const handleUploadImage = async (
    file: File,
    options: {
      maxWidth: number;
      maxHeight: number;
      maxBytes: number;
      preserveAlpha?: boolean;
    },
    onUrl: (url: string) => void,
    key: string
  ) => {
    setUploadingKey(key);
    setStatus(null);
    try {
      const result = await compressImageToDataUrl(file, options);
      onUrl(result.dataUrl);
      setStatus({
        type: "ok",
        msg: `Image compressée en WebP (${formatKb(result.bytes)}) et prête à enregistrer dans Firestore (sans Storage).`,
      });
    } catch (err) {
      setStatus({
        type: "err",
        msg: err instanceof Error ? err.message : "Échec de la compression image.",
      });
    } finally {
      setUploadingKey(null);
    }
  };

  const updateSlide = (idx: number, patch: Partial<HeroSlide>) => {
    setDraft((prev) => {
      const slides = [...prev.slides];
      slides[idx] = { ...slides[idx], ...patch };
      return { ...prev, slides };
    });
  };

  const addSlide = () => {
    setDraft((prev) => ({
      ...prev,
      slides: [
        ...prev.slides,
        {
          id: `slide-${Date.now()}`,
          title: "Nouveau slide promotionnel",
          subtitle: "Décrivez votre pack ou offre spéciale en FCFA.",
          priceLabel: "Dès 295 000 FCFA",
          imageUrl: "/images/hero-commerce.webp",
          primaryCtaLabel: "Voir le pack",
          primaryCtaHref: "/configurateur",
          secondaryCtaLabel: "Composer mon pack",
          secondaryCtaHref: "/configurateur",
          order: prev.slides.length + 1,
          isActive: true,
        },
      ],
    }));
  };

  const removeSlide = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      slides: prev.slides.filter((_, i) => i !== idx),
    }));
  };

  const settingsBytes = estimateJsonBytes(draft);
  const isTooLarge = settingsBytes > FIRESTORE_DOC_SAFE_LIMIT_BYTES;

  const handleSave = async () => {
    if (isTooLarge) {
      setStatus({
        type: "err",
        msg: `Le document settings/global fait ${formatKb(settingsBytes)} (limite sûre : ${formatKb(FIRESTORE_DOC_SAFE_LIMIT_BYTES)}). Utilisez des images plus légères ou des URLs.`,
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
        msg: `Apparence, charte graphique, logo et diaporama enregistrés dans Firestore (${formatKb(settingsBytes)}).`,
      });
    } catch (err) {
      setStatus({
        type: "err",
        msg: err instanceof Error ? err.message : "Erreur lors de l'enregistrement.",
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
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{status.msg}</span>
        </div>
      )}

      {/* Identité & Charte */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
        <h3 className="text-base font-extrabold text-[var(--color-primary)]">
          Identité visuelle &amp; couleurs de la charte
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="space-y-1 text-xs font-semibold text-slate-700">
            <span>Nom de la marque</span>
            <input
              type="text"
              value={draft.brandName}
              onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
              disabled={!canEdit}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700">
            <span>Slogan</span>
            <input
              type="text"
              value={draft.slogan}
              onChange={(e) => setDraft({ ...draft, slogan: e.target.value })}
              disabled={!canEdit}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
          </label>
          <div className="md:col-span-2 flex flex-col sm:flex-row gap-3 items-start sm:items-end">
            {draft.logoUrl && (
              <div className="h-12 w-28 rounded-lg border border-slate-200 bg-slate-50 p-1.5 flex items-center justify-center shrink-0">
                <img
                  src={draft.logoUrl}
                  alt="Aperçu logo"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            )}
            <label className="flex-1 w-full space-y-1 text-xs font-semibold text-slate-700">
              <span>Logo (URL ou image enregistrée dans Firestore)</span>
              <input
                type="text"
                value={draft.logoUrl}
                onChange={(e) => setDraft({ ...draft, logoUrl: e.target.value })}
                disabled={!canEdit}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
              />
            </label>
            {canEdit && (
              <label className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold cursor-pointer shrink-0">
                <Upload className="h-4 w-4" />
                {uploadingKey === "logo" ? "Compression..." : "Importer (Firestore)"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      void handleUploadImage(
                        file,
                        { maxWidth: 420, maxHeight: 160, maxBytes: 60 * 1024, preserveAlpha: true },
                        (url) => setDraft((d) => ({ ...d, logoUrl: url })),
                        "logo"
                      );
                    }
                    e.target.value = "";
                  }}
                />
              </label>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {(
            [
              ["primary", "Primaire"],
              ["secondary", "Secondaire"],
              ["accent", "CTA / Prix"],
              ["background", "Fond page"],
              ["surface", "Surface carte"],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="rounded-xl border border-slate-200 p-2.5 flex flex-col gap-1.5 text-xs font-semibold"
            >
              <span className="text-slate-600">{label}</span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={draft.colors[key]}
                  disabled={!canEdit}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      colors: { ...draft.colors, [key]: e.target.value },
                    })
                  }
                  className="h-8 w-10 rounded cursor-pointer border-0"
                />
                <span className="text-[11px] font-mono text-slate-700">
                  {draft.colors[key]}
                </span>
              </div>
            </label>
          ))}
        </div>

        {/* Aperçu en direct de la charte */}
        <div
          className="rounded-xl border border-slate-200 p-4 space-y-3"
          style={{ backgroundColor: draft.colors.background }}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Aperçu en direct de la charte
          </div>
          <div
            className="rounded-lg px-4 py-2.5 text-white flex items-center justify-between"
            style={{ backgroundColor: draft.colors.primary }}
          >
            <span className="font-extrabold text-sm">{draft.brandName}</span>
            <span
              className="text-xs font-bold px-3 py-1 rounded-full"
              style={{ backgroundColor: draft.colors.accent }}
            >
              Composer mon pack
            </span>
          </div>
          <div
            className="rounded-lg p-3 border border-slate-200 flex items-center justify-between"
            style={{ backgroundColor: draft.colors.surface }}
          >
            <div>
              <div className="text-xs font-bold" style={{ color: draft.colors.primary }}>
                Caisse tactile Pro 15,6&quot;
              </div>
              <div className="text-[11px] font-semibold" style={{ color: draft.colors.secondary }}>
                Voir la fiche technique →
              </div>
            </div>
            <span className="font-extrabold text-sm" style={{ color: draft.colors.accent }}>
              245 000 FCFA
            </span>
          </div>
        </div>
      </div>

      {/* Coordonnées & Horaires */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <h3 className="text-base font-extrabold text-[var(--color-primary)]">
          Coordonnées officielles &amp; horaires
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="space-y-1 text-xs font-semibold text-slate-700">
            <span>Adresse</span>
            <input
              type="text"
              value={draft.address}
              disabled={!canEdit}
              onChange={(e) => setDraft({ ...draft, address: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700">
            <span>Horaires</span>
            <input
              type="text"
              value={draft.hours}
              disabled={!canEdit}
              onChange={(e) => setDraft({ ...draft, hours: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700">
            <span>Téléphone</span>
            <input
              type="text"
              value={draft.phone}
              disabled={!canEdit}
              onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700">
            <span>WhatsApp</span>
            <input
              type="text"
              value={draft.whatsapp}
              disabled={!canEdit}
              onChange={(e) => setDraft({ ...draft, whatsapp: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700">
            <span>Site principal</span>
            <input
              type="text"
              value={draft.websiteUrl}
              disabled={!canEdit}
              onChange={(e) => setDraft({ ...draft, websiteUrl: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-700">
            <span>Lien Facebook</span>
            <input
              type="text"
              value={draft.facebookUrl}
              disabled={!canEdit}
              onChange={(e) => setDraft({ ...draft, facebookUrl: e.target.value })}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
          </label>
        </div>
      </div>

      {/* Slides Hero Slider */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-[var(--color-primary)]">
            Diaporama d&apos;accueil (Hero Slider)
          </h3>
          {canEdit && (
            <button
              type="button"
              onClick={addSlide}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold px-3 h-9 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Ajouter un slide
            </button>
          )}
        </div>

        <div className="space-y-4">
          {draft.slides.map((slide, idx) => (
            <div
              key={slide.id}
              className="rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/60"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--color-primary)]">
                  Slide #{idx + 1}
                </span>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={slide.isActive}
                      disabled={!canEdit}
                      onChange={(e) =>
                        updateSlide(idx, { isActive: e.target.checked })
                      }
                    />
                    Actif
                  </label>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => removeSlide(idx)}
                      className="text-red-500 hover:text-red-700 cursor-pointer"
                      aria-label="Supprimer slide"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={slide.title}
                  disabled={!canEdit}
                  onChange={(e) => updateSlide(idx, { title: e.target.value })}
                  placeholder="Titre"
                  className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                />
                <input
                  type="text"
                  value={slide.priceLabel}
                  disabled={!canEdit}
                  onChange={(e) => updateSlide(idx, { priceLabel: e.target.value })}
                  placeholder="Mention prix (ex: Dès 385 000 FCFA)"
                  className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                />
                <input
                  type="text"
                  value={slide.subtitle}
                  disabled={!canEdit}
                  onChange={(e) => updateSlide(idx, { subtitle: e.target.value })}
                  placeholder="Sous-titre"
                  className="md:col-span-2 h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                />
                <div className="md:col-span-2 flex gap-2 items-center">
                  {slide.imageUrl && (
                    <img
                      src={slide.imageUrl}
                      alt=""
                      className="h-10 w-16 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                    />
                  )}
                  <input
                    type="text"
                    value={slide.imageUrl}
                    disabled={!canEdit}
                    onChange={(e) => updateSlide(idx, { imageUrl: e.target.value })}
                    placeholder="URL image WebP ou import direct Firestore"
                    className="flex-1 h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                  />
                  {canEdit && (
                    <label className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold cursor-pointer shrink-0">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingKey === slide.id ? "..." : "Importer (Firestore)"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            void handleUploadImage(
                              file,
                              { maxWidth: 1080, maxHeight: 620, maxBytes: 140 * 1024 },
                              (url) => updateSlide(idx, { imageUrl: url }),
                              slide.id
                            );
                          }
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </div>
                <input
                  type="text"
                  value={slide.primaryCtaHref}
                  disabled={!canEdit}
                  onChange={(e) =>
                    updateSlide(idx, { primaryCtaHref: e.target.value })
                  }
                  placeholder="Lien bouton principal"
                  className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                />
                <input
                  type="number"
                  value={slide.order}
                  disabled={!canEdit}
                  onChange={(e) =>
                    updateSlide(idx, { order: Number(e.target.value) || 1 })
                  }
                  placeholder="Ordre"
                  className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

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
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-accent)] hover:opacity-95 disabled:opacity-60 text-white font-bold text-sm px-6 h-12 shadow-sm cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? "Enregistrement..." : "Enregistrer les modifications"}
          </button>
        </div>
      )}
    </div>
  );
}
