"use client";

import { useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  CheckCircle2,
  AlertCircle,
  Upload,
  RefreshCw,
} from "lucide-react";
import {
  removeCategory,
  removeProduct,
  saveCategory,
  saveProduct,
  syncDefaultProductImages,
} from "@/lib/data/store";
import {
  compressImageToDataUrl,
  estimateJsonBytes,
  FIRESTORE_DOC_SAFE_LIMIT_BYTES,
  formatKb,
} from "@/lib/media/compressImageToDataUrl";
import { formatXof, slugify } from "@/lib/utils";
import type { BadgeType, Category, ConfiguratorType, Product } from "@/types/pos";

export function CatalogTab({
  categories,
  products,
  onSaved,
  canEdit,
}: {
  categories: Category[];
  products: Product[];
  onSaved: () => Promise<void>;
  canEdit: boolean;
}) {
  const [editingProd, setEditingProd] = useState<Product | null>(null);
  const [specRows, setSpecRows] = useState<{ key: string; value: string }[]>([]);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [uploadingImg, setUploadingImg] = useState(false);

  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [syncingImgs, setSyncingImgs] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const handleSyncDefaultImages = async () => {
    setSyncingImgs(true);
    setStatus(null);
    try {
      const { added, updatedImages } = await syncDefaultProductImages(products);
      await onSaved();
      setStatus({
        type: "ok",
        msg:
          added > 0 || updatedImages > 0
            ? `Synchronisation réussie : ${added} nouveau(x) produit(s) ajouté(s), ${updatedImages} photo(s) actualisée(s) (prix, stocks et photos importées conservés).`
            : "Le catalogue et toutes les photos par défaut sont déjà à jour dans Firestore.",
      });
    } catch (err) {
      setStatus({
        type: "err",
        msg:
          err instanceof Error
            ? err.message
            : "Erreur lors de l'actualisation des photos.",
      });
    } finally {
      setSyncingImgs(false);
    }
  };

  const openEditProduct = (prod: Product) => {
    const clone = structuredClone(prod);
    setEditingProd(clone);
    setSpecRows(
      Object.entries(clone.specs || {}).map(([key, value]) => ({ key, value }))
    );
    setNewImageUrl("");
  };

  const openNewProduct = () => {
    openEditProduct({
      id: `prod-${Date.now()}`,
      slug: "",
      title: "",
      categoryId: categories[0]?.id || "cat-caisses-tpe",
      priceXof: 50000,
      stock: 10,
      images: ["/images/products/prod-terminal.webp"],
      specs: { Garantie: "12 mois SenServices Technology" },
      compatibilities: ["universal"],
      badge: null,
      shortDescription: "",
      configuratorType: "peripheral",
      isActive: true,
      featured: false,
    });
  };

  const handleUploadProductImage = async (file: File) => {
    if (!editingProd) return;
    setUploadingImg(true);
    setStatus(null);
    try {
      const result = await compressImageToDataUrl(file, {
        maxWidth: 800,
        maxHeight: 640,
        maxBytes: 140 * 1024,
      });
      setEditingProd({
        ...editingProd,
        images: [...editingProd.images.filter(Boolean), result.dataUrl],
      });
      setStatus({
        type: "ok",
        msg: `Photo compressée en WebP (${formatKb(result.bytes)}) — cliquez sur « Enregistrer » pour sauvegarder dans Firestore.`,
      });
    } catch (err) {
      setStatus({
        type: "err",
        msg: err instanceof Error ? err.message : "Échec de la compression image.",
      });
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProd) return;
    setStatus(null);
    try {
      const specsObj: Record<string, string> = {};
      for (const row of specRows) {
        if (row.key.trim()) specsObj[row.key.trim()] = row.value.trim();
      }
      const cleanImages = editingProd.images.map((u) => u.trim()).filter(Boolean);
      const trimmedOfficialUrl = editingProd.officialUrl?.trim();
      const trimmedPriceSuffix = editingProd.priceSuffix?.trim();
      const { officialUrl: _oldUrl, priceSuffix: _oldSuffix, ...restProd } = editingProd;
      void _oldUrl;
      void _oldSuffix;
      const clean: Product = {
        ...restProd,
        slug: editingProd.slug.trim() || slugify(editingProd.title),
        images: cleanImages.length ? cleanImages : ["/images/products/prod-terminal.webp"],
        specs: specsObj,
        ...(trimmedOfficialUrl ? { officialUrl: trimmedOfficialUrl } : {}),
        ...(trimmedPriceSuffix ? { priceSuffix: trimmedPriceSuffix } : {}),
      };
      const docBytes = estimateJsonBytes(clean);
      if (docBytes > FIRESTORE_DOC_SAFE_LIMIT_BYTES) {
        setStatus({
          type: "err",
          msg: `Ce produit pèse ${formatKb(docBytes)} (limite sûre Firestore : ${formatKb(FIRESTORE_DOC_SAFE_LIMIT_BYTES)}). Supprimez une photo ou réduisez le nombre d'images.`,
        });
        return;
      }
      await saveProduct(clean);
      await onSaved();
      setEditingProd(null);
      setStatus({
        type: "ok",
        msg: `Produit, photos et fiche technique enregistrés dans Firestore (${formatKb(docBytes)}).`,
      });
    } catch (err) {
      setStatus({
        type: "err",
        msg: err instanceof Error ? err.message : "Erreur d'enregistrement.",
      });
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!confirm("Supprimer ce produit du catalogue ?")) return;
    try {
      await removeProduct(id);
      await onSaved();
      setStatus({ type: "ok", msg: "Produit supprimé." });
    } catch (err) {
      setStatus({
        type: "err",
        msg: err instanceof Error ? err.message : "Erreur de suppression.",
      });
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCat) return;
    try {
      await saveCategory({
        ...editingCat,
        slug: editingCat.slug.trim() || slugify(editingCat.name),
      });
      await onSaved();
      setEditingCat(null);
      setStatus({ type: "ok", msg: "Catégorie enregistrée." });
    } catch (err) {
      setStatus({
        type: "err",
        msg: err instanceof Error ? err.message : "Erreur catégorie.",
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
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{status.msg}</span>
        </div>
      )}

      {/* Catégories */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-[var(--color-primary)]">
            Catégories latérales ({categories.length})
          </h3>
          {canEdit && (
            <button
              type="button"
              onClick={() =>
                setEditingCat({
                  id: `cat-${Date.now()}`,
                  name: "",
                  slug: "",
                  icon: "Box",
                  order: categories.length + 1,
                  isActive: true,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold px-3 h-9 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Ajouter catégorie
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2 bg-slate-50/50"
            >
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 truncate">
                  {cat.order}. {cat.name}
                </div>
                <div className="text-[11px] text-slate-500">
                  {cat.isActive ? "Active" : "Masquée"} • {cat.icon}
                </div>
              </div>
              {canEdit && (
                <div className="flex gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingCat({ ...cat })}
                    className="p-2 text-slate-600 hover:text-[var(--color-secondary)] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirm("Supprimer cette catégorie ?")) return;
                      await removeCategory(cat.id);
                      await onSaved();
                    }}
                    className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Produits */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-extrabold text-[var(--color-primary)]">
            Catalogue produits ({products.length})
          </h3>
          {canEdit && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={syncingImgs}
                onClick={() => void handleSyncDefaultImages()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-60 text-slate-700 text-xs font-bold px-3 h-10 cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncingImgs ? "animate-spin" : ""}`}
                />
                {syncingImgs
                  ? "Synchronisation..."
                  : "Synchroniser catalogue & photos"}
              </button>
              <button
                type="button"
                onClick={openNewProduct}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-bold px-3.5 h-10 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Nouveau produit
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <th className="py-2.5 pr-3">Produit</th>
                <th className="py-2.5 pr-3">Prix FCFA</th>
                <th className="py-2.5 pr-3">Stock</th>
                <th className="py-2.5 pr-3">Badge</th>
                <th className="py-2.5 pr-3">Type config.</th>
                {canEdit && <th className="py-2.5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={p.images[0] || "/images/products/prod-terminal.webp"}
                        alt={p.title}
                        className="h-10 w-12 rounded-lg object-cover bg-slate-100 shrink-0"
                      />
                      <span className="font-semibold text-slate-900 line-clamp-1">
                        {p.title}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 font-bold text-[var(--color-accent)] whitespace-nowrap">
                    {formatXof(p.priceXof)}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={
                        p.stock <= 5
                          ? "rounded-full bg-amber-100 text-amber-800 px-2 py-0.5 text-xs font-bold"
                          : "text-sm"
                      }
                    >
                      {p.stock}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-xs">{p.badge || "—"}</td>
                  <td className="py-2.5 pr-3 text-xs text-slate-500">
                    {p.configuratorType || "—"}
                  </td>
                  {canEdit && (
                    <td className="py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditProduct(p)}
                        className="p-2 text-slate-600 hover:text-[var(--color-secondary)] cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteProduct(p.id)}
                        className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modale Produit complète */}
      {editingProd && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProduct}
            className="bg-white rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h4 className="font-extrabold text-[var(--color-primary)]">
                Éditer produit &amp; fiche technique
              </h4>
              <button
                type="button"
                onClick={() => setEditingProd(null)}
                className="cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input
                type="text"
                required
                placeholder="Titre produit"
                value={editingProd.title}
                onChange={(e) =>
                  setEditingProd({ ...editingProd, title: e.target.value })
                }
                className="sm:col-span-2 h-10 px-3 rounded-lg border border-slate-200"
              />
              <input
                type="number"
                required
                placeholder="Prix en FCFA"
                value={editingProd.priceXof}
                onChange={(e) =>
                  setEditingProd({
                    ...editingProd,
                    priceXof: Number(e.target.value) || 0,
                  })
                }
                className="h-10 px-3 rounded-lg border border-slate-200"
              />
              <input
                type="number"
                placeholder="Stock"
                value={editingProd.stock}
                onChange={(e) =>
                  setEditingProd({
                    ...editingProd,
                    stock: Number(e.target.value) || 0,
                  })
                }
                className="h-10 px-3 rounded-lg border border-slate-200"
              />
              <select
                value={editingProd.categoryId}
                onChange={(e) =>
                  setEditingProd({ ...editingProd, categoryId: e.target.value })
                }
                className="h-10 px-3 rounded-lg border border-slate-200 bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={editingProd.badge || ""}
                onChange={(e) =>
                  setEditingProd({
                    ...editingProd,
                    badge: (e.target.value || null) as BadgeType,
                  })
                }
                className="h-10 px-3 rounded-lg border border-slate-200 bg-white"
              >
                <option value="">Aucun badge</option>
                <option value="Nouveau">Nouveau</option>
                <option value="Populaire">Populaire</option>
                <option value="Sur devis">Sur devis</option>
              </select>
              <select
                value={editingProd.configuratorType || "peripheral"}
                onChange={(e) =>
                  setEditingProd({
                    ...editingProd,
                    configuratorType: e.target.value as ConfiguratorType,
                  })
                }
                className="h-10 px-3 rounded-lg border border-slate-200 bg-white"
              >
                <option value="terminal">Terminal POS</option>
                <option value="peripheral">Périphérique</option>
                <option value="consumable">Consommable</option>
                <option value="software">Logiciel</option>
                <option value="ups">Onduleur</option>
                <option value="service">Service</option>
              </select>
              <input
                type="text"
                placeholder="Tags compatibilité (ex: universal, usb, windows)"
                value={(editingProd.compatibilities || []).join(", ")}
                onChange={(e) =>
                  setEditingProd({
                    ...editingProd,
                    compatibilities: e.target.value
                      .split(",")
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="h-10 px-3 rounded-lg border border-slate-200"
              />
              <input
                type="url"
                placeholder="Site officiel (ex: https://foxgescom.senservicestechnology.online)"
                value={editingProd.officialUrl || ""}
                onChange={(e) =>
                  setEditingProd({
                    ...editingProd,
                    officialUrl: e.target.value,
                  })
                }
                className="h-10 px-3 rounded-lg border border-slate-200"
              />
              <input
                type="text"
                placeholder="Suffixe prix (ex: / mois)"
                value={editingProd.priceSuffix || ""}
                onChange={(e) =>
                  setEditingProd({
                    ...editingProd,
                    priceSuffix: e.target.value,
                  })
                }
                className="h-10 px-3 rounded-lg border border-slate-200"
              />
              <textarea
                rows={2}
                placeholder="Description courte (résumé carte produit)"
                value={editingProd.shortDescription}
                onChange={(e) =>
                  setEditingProd({
                    ...editingProd,
                    shortDescription: e.target.value,
                  })
                }
                className="sm:col-span-2 p-3 rounded-lg border border-slate-200"
              />
              <textarea
                rows={3}
                placeholder="Description détaillée : ce que fait ce logiciel / produit au quotidien..."
                value={editingProd.longDescription || ""}
                onChange={(e) =>
                  setEditingProd({
                    ...editingProd,
                    longDescription: e.target.value,
                  })
                }
                className="sm:col-span-2 p-3 rounded-lg border border-slate-200"
              />
              <textarea
                rows={4}
                placeholder="Fonctionnalités clés (1 ligne par fonctionnalité)"
                value={(editingProd.features || []).join("\n")}
                onChange={(e) =>
                  setEditingProd({
                    ...editingProd,
                    features: e.target.value
                      .split("\n")
                      .map((line) => line.trim())
                      .filter(Boolean),
                  })
                }
                className="sm:col-span-2 p-3 rounded-lg border border-slate-200 text-xs"
              />
            </div>

            {/* Images (multi-images stockées directement dans Firestore en WebP) */}
            <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5 bg-slate-50/50">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase text-slate-600">
                  Images produit ({editingProd.images.length}) •{" "}
                  {formatKb(estimateJsonBytes(editingProd))} /{" "}
                  {formatKb(FIRESTORE_DOC_SAFE_LIMIT_BYTES)}
                </span>
                <label className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-slate-200 px-3 h-8 text-xs font-bold cursor-pointer hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingImg ? "Compression..." : "Importer image (Firestore)"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadProductImage(f);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                {editingProd.images.map((imgUrl, idx) => (
                  <div
                    key={`${imgUrl}-${idx}`}
                    className="relative group rounded-lg overflow-hidden border border-slate-200 bg-white"
                  >
                    <img
                      src={imgUrl}
                      alt=""
                      className="h-16 w-20 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditingProd({
                          ...editingProd,
                          images: editingProd.images.filter((_, i) => i !== idx),
                        })
                      }
                      className="absolute top-0.5 right-0.5 h-5 w-5 rounded-full bg-red-600 text-white flex items-center justify-center text-[10px] cursor-pointer"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newImageUrl}
                  onChange={(e) => setNewImageUrl(e.target.value)}
                  placeholder="Coller une URL d'image..."
                  className="flex-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newImageUrl.trim()) return;
                    setEditingProd({
                      ...editingProd,
                      images: [...editingProd.images, newImageUrl.trim()],
                    });
                    setNewImageUrl("");
                  }}
                  className="h-9 px-3 rounded-lg bg-[var(--color-primary)] text-white text-xs font-bold cursor-pointer"
                >
                  Ajouter
                </button>
              </div>
            </div>

            {/* Éditeur clé / valeur des fiches techniques */}
            <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5 bg-slate-50/50">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-slate-600">
                  Fiche technique (clé / valeur)
                </span>
                <button
                  type="button"
                  onClick={() => setSpecRows((r) => [...r, { key: "", value: "" }])}
                  className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2.5 h-8 text-xs font-bold cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Ajouter ligne
                </button>
              </div>
              <div className="space-y-2">
                {specRows.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={row.key}
                      onChange={(e) => {
                        const copy = [...specRows];
                        copy[idx].key = e.target.value;
                        setSpecRows(copy);
                      }}
                      placeholder="Ex: Garantie"
                      className="col-span-5 h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                    />
                    <input
                      type="text"
                      value={row.value}
                      onChange={(e) => {
                        const copy = [...specRows];
                        copy[idx].value = e.target.value;
                        setSpecRows(copy);
                      }}
                      placeholder="Ex: 12 mois sur site"
                      className="col-span-6 h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setSpecRows((r) => r.filter((_, i) => i !== idx))
                      }
                      className="col-span-1 text-red-500 hover:text-red-700 justify-self-center cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex gap-4">
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={editingProd.isActive}
                    onChange={(e) =>
                      setEditingProd({ ...editingProd, isActive: e.target.checked })
                    }
                  />
                  Actif
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProd.featured)}
                    onChange={(e) =>
                      setEditingProd({
                        ...editingProd,
                        featured: e.target.checked,
                      })
                    }
                  />
                  Mis en avant (Accueil)
                </label>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProd(null)}
                  className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 h-10 px-5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-bold cursor-pointer"
                >
                  <Save className="h-4 w-4" />
                  Enregistrer
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Modale Catégorie */}
      {editingCat && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCategory}
            className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3 shadow-2xl"
          >
            <h4 className="font-extrabold text-[var(--color-primary)]">
              Éditer catégorie
            </h4>
            <input
              type="text"
              required
              placeholder="Nom de la catégorie"
              value={editingCat.name}
              onChange={(e) =>
                setEditingCat({ ...editingCat, name: e.target.value })
              }
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Icône Lucide (ex: Printer)"
                value={editingCat.icon}
                onChange={(e) =>
                  setEditingCat({ ...editingCat, icon: e.target.value })
                }
                className="h-10 px-3 rounded-lg border border-slate-200 text-sm"
              />
              <input
                type="number"
                placeholder="Ordre"
                value={editingCat.order}
                onChange={(e) =>
                  setEditingCat({
                    ...editingCat,
                    order: Number(e.target.value) || 1,
                  })
                }
                className="h-10 px-3 rounded-lg border border-slate-200 text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={editingCat.isActive}
                onChange={(e) =>
                  setEditingCat({ ...editingCat, isActive: e.target.checked })
                }
              />
              Visible dans le menu
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCat(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="h-10 px-5 rounded-xl bg-[var(--color-accent)] text-white text-xs font-bold cursor-pointer"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
