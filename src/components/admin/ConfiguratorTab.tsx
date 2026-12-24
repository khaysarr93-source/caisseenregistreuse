"use client";

import { useEffect, useState } from "react";
import { Save, Plus, Trash2, CheckCircle2, AlertCircle, Link2, Upload } from "lucide-react";
import { savePack, saveProduct, saveSettings } from "@/lib/data/store";
import {
  compressImageToDataUrl,
  estimateJsonBytes,
  FIRESTORE_DOC_SAFE_LIMIT_BYTES,
  formatKb,
} from "@/lib/media/compressImageToDataUrl";
import { calculateConfiguratorPricing, isProductCompatibleWithTerminal } from "@/lib/pricing";
import { formatXof } from "@/lib/utils";
import type { DiscountRule, Pack, Product, SiteSettings } from "@/types/pos";

export function ConfiguratorTab({
  settings,
  packs,
  products,
  onSaved,
  canEdit,
}: {
  settings: SiteSettings;
  packs: Pack[];
  products: Product[];
  onSaved: () => Promise<void>;
  canEdit: boolean;
}) {
  const [rules, setRules] = useState<DiscountRule[]>(() =>
    structuredClone(settings.discountRules)
  );
  const [packDrafts, setPackDrafts] = useState<Pack[]>(() =>
    structuredClone(packs)
  );

  useEffect(() => {
    setRules(structuredClone(settings.discountRules));
  }, [settings.discountRules]);

  useEffect(() => {
    setPackDrafts(structuredClone(packs));
  }, [packs]);

  const terminals = products.filter((p) => p.configuratorType === "terminal");
  const peripheralsAndSw = products.filter(
    (p) =>
      p.configuratorType === "peripheral" ||
      p.configuratorType === "software" ||
      p.configuratorType === "consumable" ||
      p.configuratorType === "ups"
  );
  const softwares = products.filter((p) => p.configuratorType === "software");
  const services = products.filter((p) => p.configuratorType === "service");
  const hardwareForPack = products.filter(
    (p) =>
      p.configuratorType === "terminal" ||
      p.configuratorType === "peripheral" ||
      p.configuratorType === "consumable" ||
      p.configuratorType === "ups"
  );

  const [selectedTermId, setSelectedTermId] = useState<string>(
    terminals[0]?.id || ""
  );
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingPackId, setUploadingPackId] = useState<string | null>(null);

  const handleUploadPackImage = async (packIdx: number, packId: string, file: File) => {
    setUploadingPackId(packId);
    setStatus(null);
    try {
      const result = await compressImageToDataUrl(file, {
        maxWidth: 900,
        maxHeight: 540,
        maxBytes: 140 * 1024,
      });
      setPackDrafts((prev) => {
        const copy = structuredClone(prev);
        copy[packIdx].imageUrl = result.dataUrl;
        return copy;
      });
      setStatus({
        type: "ok",
        msg: `Image du pack compressée en WebP (${formatKb(result.bytes)}) — cliquez sur « Enregistrer ce pack ».`,
      });
    } catch (err) {
      setStatus({
        type: "err",
        msg: err instanceof Error ? err.message : "Échec de la compression image.",
      });
    } finally {
      setUploadingPackId(null);
    }
  };

  const selectedTerminal = terminals.find((t) => t.id === selectedTermId) || null;

  const saveRules = async () => {
    setSaving(true);
    setStatus(null);
    try {
      await saveSettings({ ...settings, discountRules: rules });
      await onSaved();
      setStatus({ type: "ok", msg: "Règles de remises automatiques enregistrées." });
    } catch (err) {
      setStatus({
        type: "err",
        msg: err instanceof Error ? err.message : "Erreur lors de l'enregistrement.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCompatibility = async (targetProd: Product) => {
    if (!selectedTerminal || !canEdit) return;
    setStatus(null);
    const termTag = `term:${selectedTerminal.id}`;
    const currentTags = targetProd.compatibilities || [];
    const currentlyCompatible = isProductCompatibleWithTerminal(
      targetProd,
      selectedTerminal
    );

    let nextTags: string[];
    if (currentlyCompatible) {
      // Retirer "universal" si présent pour rendre la restriction explicite
      const base = currentTags.filter((t) => t !== "universal" && t !== termTag);
      const otherTerms = terminals
        .filter((t) => t.id !== selectedTerminal.id)
        .map((t) => `term:${t.id}`);
      nextTags = currentTags.includes("universal")
        ? Array.from(new Set([...base, ...otherTerms]))
        : base;
    } else {
      nextTags = Array.from(new Set([...currentTags, termTag]));
    }

    try {
      await saveProduct({ ...targetProd, compatibilities: nextTags });
      // S'assurer que le terminal possède aussi son propre tag
      if (!(selectedTerminal.compatibilities || []).includes(termTag)) {
        await saveProduct({
          ...selectedTerminal,
          compatibilities: Array.from(
            new Set([...(selectedTerminal.compatibilities || []), termTag])
          ),
        });
      }
      await onSaved();
      setStatus({
        type: "ok",
        msg: `Compatibilité mise à jour entre « ${selectedTerminal.title} » et « ${targetProd.title} ».`,
      });
    } catch (err) {
      setStatus({
        type: "err",
        msg: err instanceof Error ? err.message : "Erreur compatibilité.",
      });
    }
  };

  const handleSavePack = async (pack: Pack) => {
    setStatus(null);
    const bytes = estimateJsonBytes(pack);
    if (bytes > FIRESTORE_DOC_SAFE_LIMIT_BYTES) {
      setStatus({
        type: "err",
        msg: `Le pack fait ${formatKb(bytes)} (limite sûre : ${formatKb(FIRESTORE_DOC_SAFE_LIMIT_BYTES)}). Utilisez une image plus légère.`,
      });
      return;
    }
    try {
      await savePack(pack);
      await onSaved();
      setStatus({ type: "ok", msg: `Pack « ${pack.title} » mis à jour dans Firestore (${formatKb(bytes)}).` });
    } catch (err) {
      setStatus({
        type: "err",
        msg: err instanceof Error ? err.message : "Erreur pack.",
      });
    }
  };

  const updatePackItem = (
    packIdx: number,
    productId: string,
    qty: number
  ) => {
    setPackDrafts((prev) => {
      const copy = structuredClone(prev);
      const items = copy[packIdx].items || [];
      const existingIdx = items.findIndex((i) => i.productId === productId);
      if (qty <= 0) {
        copy[packIdx].items = items.filter((i) => i.productId !== productId);
      } else if (existingIdx >= 0) {
        copy[packIdx].items[existingIdx].quantity = qty;
      } else {
        copy[packIdx].items.push({ productId, quantity: qty });
      }
      return copy;
    });
  };

  const computePackTotal = (pack: Pack) => {
    const firstTerm = pack.items.find(
      (i) => products.find((p) => p.id === i.productId)?.configuratorType === "terminal"
    );
    const periphs = pack.items.filter((i) => i.productId !== firstTerm?.productId);
    return calculateConfiguratorPricing({
      terminalId: firstTerm?.productId || null,
      terminalQty: firstTerm?.quantity || 1,
      selectedPeripherals: periphs,
      softwareId: pack.softwareId || null,
      selectedServiceIds: pack.serviceIds || [],
      products,
      discountRules: rules,
      packOverridePercent: pack.discountPercent,
    });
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

      {/* Paliers de remises */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold text-[var(--color-primary)]">
            Remises automatiques par palier
          </h3>
          {canEdit && (
            <button
              type="button"
              onClick={() =>
                setRules((r) => [
                  ...r,
                  {
                    id: `rule-${Date.now()}`,
                    label: "Nouvelle remise",
                    minAmountXof: 500000,
                    minTerminals: 1,
                    discountPercent: 5,
                    isActive: true,
                  },
                ])
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold px-3 h-9 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Ajouter palier
            </button>
          )}
        </div>

        <div className="space-y-2.5">
          {rules.map((rule, idx) => (
            <div
              key={rule.id}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-slate-50 border border-slate-200 rounded-xl p-3"
            >
              <input
                type="text"
                disabled={!canEdit}
                value={rule.label}
                onChange={(e) => {
                  const copy = [...rules];
                  copy[idx].label = e.target.value;
                  setRules(copy);
                }}
                placeholder="Libellé"
                className="sm:col-span-4 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
              />
              <input
                type="number"
                disabled={!canEdit}
                value={rule.minAmountXof}
                onChange={(e) => {
                  const copy = [...rules];
                  copy[idx].minAmountXof = Number(e.target.value) || 0;
                  setRules(copy);
                }}
                placeholder="Seuil FCFA"
                className="sm:col-span-3 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
              />
              <input
                type="number"
                disabled={!canEdit}
                value={rule.minTerminals}
                onChange={(e) => {
                  const copy = [...rules];
                  copy[idx].minTerminals = Number(e.target.value) || 1;
                  setRules(copy);
                }}
                placeholder="Min caisses"
                className="sm:col-span-2 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
              />
              <input
                type="number"
                disabled={!canEdit}
                value={rule.discountPercent}
                onChange={(e) => {
                  const copy = [...rules];
                  copy[idx].discountPercent = Number(e.target.value) || 0;
                  setRules(copy);
                }}
                placeholder="%"
                className="sm:col-span-2 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-bold"
              />
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setRules((r) => r.filter((_, i) => i !== idx))}
                  className="sm:col-span-1 text-red-500 hover:text-red-700 justify-self-end cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        {canEdit && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={saveRules}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-accent)] text-white text-xs font-bold px-5 h-10 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              Sauvegarder les remises
            </button>
          </div>
        )}
      </div>

      {/* Matrice visuelle de compatibilités */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold text-[var(--color-primary)] flex items-center gap-2">
              <Link2 className="h-4 w-4 text-[var(--color-secondary)]" />
              Matrice visuelle de compatibilités
            </h3>
            <p className="text-xs text-slate-500">
              Sélectionnez une caisse puis cochez les périphériques &amp; logiciels compatibles.
            </p>
          </div>

          <select
            value={selectedTermId}
            onChange={(e) => setSelectedTermId(e.target.value)}
            className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50"
          >
            {terminals.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </div>

        {selectedTerminal && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {peripheralsAndSw.map((item) => {
              const compatible = isProductCompatibleWithTerminal(
                item,
                selectedTerminal
              );
              return (
                <label
                  key={item.id}
                  className={`rounded-xl border p-2.5 flex items-center gap-2.5 text-xs cursor-pointer transition ${
                    compatible
                      ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
                      : "bg-slate-50 border-slate-200 text-slate-500"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={compatible}
                    disabled={!canEdit}
                    onChange={() => void handleToggleCompatibility(item)}
                    className="h-4 w-4 accent-emerald-600"
                  />
                  <span className="font-semibold line-clamp-1">{item.title}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>

      {/* Packs pré-remplis par secteur (édition complète des éléments) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <h3 className="text-base font-extrabold text-[var(--color-primary)]">
          Packs recommandés par secteur
        </h3>

        <div className="space-y-4">
          {packDrafts.map((pack, idx) => {
            const calc = computePackTotal(pack);
            return (
              <div
                key={pack.id}
                className="rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/50"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-secondary)]">
                      {pack.sectorLabel}
                    </span>
                    <span className="ml-3 text-xs font-extrabold text-[var(--color-accent)]">
                      Prix calculé : {formatXof(calc.estimatedTotalXof)}
                    </span>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => void handleSavePack(pack)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-primary)] text-white text-xs font-bold px-3 h-8 cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Enregistrer ce pack
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={pack.title}
                    onChange={(e) => {
                      const copy = [...packDrafts];
                      copy[idx].title = e.target.value;
                      setPackDrafts(copy);
                    }}
                    className="md:col-span-2 h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm font-semibold"
                  />
                  <input
                    type="number"
                    disabled={!canEdit}
                    value={pack.discountPercent}
                    onChange={(e) => {
                      const copy = [...packDrafts];
                      copy[idx].discountPercent = Number(e.target.value) || 0;
                      setPackDrafts(copy);
                    }}
                    placeholder="Remise %"
                    className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm font-bold"
                  />
                  <select
                    disabled={!canEdit}
                    value={pack.softwareId}
                    onChange={(e) => {
                      const copy = [...packDrafts];
                      copy[idx].softwareId = e.target.value;
                      setPackDrafts(copy);
                    }}
                    className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                  >
                    {softwares.map((sw) => (
                      <option key={sw.id} value={sw.id}>
                        {sw.title}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={pack.description}
                    onChange={(e) => {
                      const copy = [...packDrafts];
                      copy[idx].description = e.target.value;
                      setPackDrafts(copy);
                    }}
                    className="md:col-span-2 h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                  />
                  <div className="md:col-span-3 flex flex-col sm:flex-row gap-2 items-start sm:items-center">
                    {pack.imageUrl && (
                      <img
                        src={pack.imageUrl}
                        alt=""
                        className="h-10 w-16 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
                      />
                    )}
                    <input
                      type="text"
                      disabled={!canEdit}
                      value={pack.imageUrl}
                      onChange={(e) => {
                        const copy = [...packDrafts];
                        copy[idx].imageUrl = e.target.value;
                        setPackDrafts(copy);
                      }}
                      placeholder="URL image pack ou import direct Firestore"
                      className="flex-1 w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                    {canEdit && (
                      <label className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold cursor-pointer shrink-0">
                        <Upload className="h-3.5 w-3.5" />
                        {uploadingPackId === pack.id ? "Compression..." : "Importer image (Firestore)"}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleUploadPackImage(idx, pack.id, f);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>

                {/* Contenu détaillé matériel du pack */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase text-slate-500">
                    Matériel inclus (quantité = 0 pour retirer)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {hardwareForPack.map((prod) => {
                      const existing = pack.items.find((i) => i.productId === prod.id);
                      const qty = existing?.quantity || 0;
                      return (
                        <div
                          key={prod.id}
                          className={`rounded-lg border px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs ${
                            qty > 0 ? "bg-white border-[var(--color-secondary)]" : "bg-slate-100/70 border-slate-200"
                          }`}
                        >
                          <span className="truncate font-medium">{prod.title}</span>
                          <input
                            type="number"
                            min={0}
                            max={20}
                            disabled={!canEdit}
                            value={qty}
                            onChange={(e) =>
                              updatePackItem(idx, prod.id, Number(e.target.value) || 0)
                            }
                            className="w-12 h-7 text-center rounded border border-slate-200 bg-white font-bold"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Services inclus */}
                <div className="flex flex-wrap gap-2">
                  {services.map((srv) => {
                    const checked = (pack.serviceIds || []).includes(srv.id);
                    return (
                      <label
                        key={srv.id}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-slate-200 px-2.5 py-1.5 text-xs font-medium cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={!canEdit}
                          onChange={() => {
                            setPackDrafts((prev) => {
                              const copy = structuredClone(prev);
                              const list = copy[idx].serviceIds || [];
                              copy[idx].serviceIds = checked
                                ? list.filter((id) => id !== srv.id)
                                : [...list, srv.id];
                              return copy;
                            });
                          }}
                        />
                        <span>{srv.title.split("(")[0].trim()}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
