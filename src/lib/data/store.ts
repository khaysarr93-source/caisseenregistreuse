import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  limit,
} from "firebase/firestore";
import { getFirebaseDb } from "@/lib/firebase/client";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_PACKS,
  DEFAULT_PRODUCTS,
  DEFAULT_SETTINGS,
} from "@/lib/data/seed-data";
import type {
  AdminUser,
  Category,
  Order,
  Pack,
  Product,
  Quote,
  SiteSettings,
  UserRole,
} from "@/types/pos";

const LOCAL_CACHE_KEY = "senservices_pos_catalog_v2";

export interface CatalogBundle {
  settings: SiteSettings;
  categories: Category[];
  products: Product[];
  packs: Pack[];
  source: "firestore" | "cache" | "seed";
}

function stripLargeDataUrls(bundle: Omit<CatalogBundle, "source">): Omit<CatalogBundle, "source"> {
  const cleanUrl = (url: string, fallback: string) =>
    url && url.startsWith("data:") && url.length > 40_000 ? fallback : url;

  return {
    settings: {
      ...bundle.settings,
      logoUrl: cleanUrl(bundle.settings.logoUrl, "/images/logo-senservices.svg"),
      slides: (bundle.settings.slides || []).map((s) => ({
        ...s,
        imageUrl: cleanUrl(s.imageUrl, "/images/hero-commerce.webp"),
      })),
    },
    categories: bundle.categories,
    products: (bundle.products || []).map((p) => ({
      ...p,
      images: (p.images || []).map((img) =>
        cleanUrl(img, "/images/products/prod-terminal.webp")
      ),
    })),
    packs: (bundle.packs || []).map((pk) => ({
      ...pk,
      imageUrl: cleanUrl(pk.imageUrl, "/images/hero-commerce.webp"),
    })),
  };
}

export function saveCatalogCache(bundle: Omit<CatalogBundle, "source">) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(bundle));
  } catch {
    // Quota localStorage atteint (images Data URL) : sauvegarder une version allégée
    try {
      localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(stripLargeDataUrls(bundle)));
    } catch {
      // localStorage indisponible
    }
  }
}

export function loadCatalogCache(): Omit<CatalogBundle, "source"> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Omit<CatalogBundle, "source">>;
    if (!parsed.settings || !parsed.products) return null;
    return {
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      categories: parsed.categories?.length ? parsed.categories : DEFAULT_CATEGORIES,
      products: parsed.products?.length ? parsed.products : DEFAULT_PRODUCTS,
      packs: parsed.packs?.length ? parsed.packs : DEFAULT_PACKS,
    };
  } catch {
    return null;
  }
}

export async function fetchPublicCatalog(): Promise<CatalogBundle> {
  const db = getFirebaseDb();
  if (!db) {
    const cached = loadCatalogCache();
    return cached
      ? { ...cached, source: "cache" }
      : {
          settings: DEFAULT_SETTINGS,
          categories: DEFAULT_CATEGORIES,
          products: DEFAULT_PRODUCTS,
          packs: DEFAULT_PACKS,
          source: "seed",
        };
  }

  try {
    const [settingsSnap, catSnap, prodSnap, packSnap] = await Promise.all([
      getDoc(doc(db, "settings", "global")),
      getDocs(query(collection(db, "categories"), orderBy("order", "asc"))),
      getDocs(collection(db, "products")),
      getDocs(collection(db, "packs")),
    ]);

    const hasRemote =
      settingsSnap.exists() || !catSnap.empty || !prodSnap.empty || !packSnap.empty;

    if (!hasRemote) {
      const cached = loadCatalogCache();
      return cached
        ? { ...cached, source: "cache" }
        : {
            settings: DEFAULT_SETTINGS,
            categories: DEFAULT_CATEGORIES,
            products: DEFAULT_PRODUCTS,
            packs: DEFAULT_PACKS,
            source: "seed",
          };
    }

    const bundle: Omit<CatalogBundle, "source"> = {
      settings: settingsSnap.exists()
        ? ({
            ...DEFAULT_SETTINGS,
            ...(settingsSnap.data() as Partial<SiteSettings>),
          } as SiteSettings)
        : DEFAULT_SETTINGS,
      categories: !catSnap.empty
        ? catSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Category, "id">),
          }))
        : DEFAULT_CATEGORIES,
      products: !prodSnap.empty
        ? prodSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Product, "id">),
          }))
        : DEFAULT_PRODUCTS,
      packs: !packSnap.empty
        ? packSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Pack, "id">),
          }))
        : DEFAULT_PACKS,
    };

    saveCatalogCache(bundle);
    return { ...bundle, source: "firestore" };
  } catch {
    const cached = loadCatalogCache();
    return cached
      ? { ...cached, source: "cache" }
      : {
          settings: DEFAULT_SETTINGS,
          categories: DEFAULT_CATEGORIES,
          products: DEFAULT_PRODUCTS,
          packs: DEFAULT_PACKS,
          source: "seed",
        };
  }
}

export async function seedFirestoreDefaults(): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase non configuré.");

  const batch = writeBatch(db);
  batch.set(doc(db, "settings", "global"), {
    ...DEFAULT_SETTINGS,
    updatedAt: new Date().toISOString(),
  });

  for (const cat of DEFAULT_CATEGORIES) {
    batch.set(doc(db, "categories", cat.id), cat);
  }
  for (const prod of DEFAULT_PRODUCTS) {
    batch.set(doc(db, "products", prod.id), prod);
  }
  for (const pack of DEFAULT_PACKS) {
    batch.set(doc(db, "packs", pack.id), pack);
  }

  await batch.commit();
}

/**
 * Synchronise de façon non destructive les produits par défaut avec Firestore :
 * - Ajoute les nouveaux produits par défaut absents de Firestore
 * - Met à jour uniquement le champ `images` des produits utilisant encore des
 *   chemins locaux `/images/...` (ne touche jamais aux prix, stocks ou Data URLs).
 */
export async function syncDefaultProductImages(
  currentProducts: Product[]
): Promise<{ added: number; updatedImages: number }> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase non configuré.");

  const currentMap = new Map(currentProducts.map((p) => [p.id, p]));
  const batch = writeBatch(db);
  let added = 0;
  let updatedImages = 0;

  for (const def of DEFAULT_PRODUCTS) {
    const existing = currentMap.get(def.id);
    if (!existing) {
      batch.set(doc(db, "products", def.id), def);
      added++;
      continue;
    }

    const patch: Record<string, unknown> = {};

    const currentImgs = existing.images || [];
    const usesOnlyLocalDefaults =
      currentImgs.length === 0 ||
      currentImgs.every((img) => img.startsWith("/images/"));
    const imgsSame =
      currentImgs.length === def.images.length &&
      currentImgs.every((img, idx) => img === def.images[idx]);
    if (usesOnlyLocalDefaults && !imgsSame) {
      patch.images = def.images;
    }

    // Ajouter les descriptions détaillées / fonctionnalités / liens officiels / tarifs par défaut si absents
    if (!existing.longDescription && def.longDescription) {
      patch.longDescription = def.longDescription;
    }
    if ((!existing.features || existing.features.length === 0) && def.features?.length) {
      patch.features = def.features;
    }
    if (!existing.officialUrl && def.officialUrl) {
      patch.officialUrl = def.officialUrl;
    }
    if (!existing.priceSuffix && def.priceSuffix) {
      patch.priceSuffix = def.priceSuffix;
    }
    if ((!existing.pricingTiers || existing.pricingTiers.length === 0) && def.pricingTiers?.length) {
      patch.pricingTiers = def.pricingTiers;
    }

    if (Object.keys(patch).length > 0) {
      batch.update(doc(db, "products", def.id), patch);
      updatedImages++;
    }
  }

  // Désactiver l'ancienne fiche générique Suite Fox (remplacée par FoxGescom, FoxPressing & FoxLavage)
  const legacyFox = currentMap.get("prod-sw-suite-fox");
  if (legacyFox?.isActive) {
    batch.update(doc(db, "products", "prod-sw-suite-fox"), { isActive: false });
    updatedImages++;
  }

  // Synchroniser les packs par défaut (ex. pack-lavage) et migrer les références à prod-sw-suite-fox
  const packsSnap = await getDocs(collection(db, "packs"));
  const existingPacks = new Map<string, Pack>();
  for (const snap of packsSnap.docs) {
    existingPacks.set(snap.id, { id: snap.id, ...(snap.data() as Omit<Pack, "id">) });
  }

  const defaultPackIds = new Set(DEFAULT_PACKS.map((p) => p.id));
  for (const defPack of DEFAULT_PACKS) {
    const existingPack = existingPacks.get(defPack.id);
    if (!existingPack) {
      batch.set(doc(db, "packs", defPack.id), defPack);
      added++;
      continue;
    }
    if (existingPack.softwareId === "prod-sw-suite-fox") {
      batch.update(doc(db, "packs", defPack.id), { softwareId: defPack.softwareId });
      updatedImages++;
    }
  }

  for (const [packId, existingPack] of existingPacks.entries()) {
    if (!defaultPackIds.has(packId) && existingPack.softwareId === "prod-sw-suite-fox") {
      batch.update(doc(db, "packs", packId), { softwareId: "prod-sw-fox-gescom" });
      updatedImages++;
    }
  }

  if (added > 0 || updatedImages > 0) {
    await batch.commit();
  }
  return { added, updatedImages };
}

export async function saveSettings(settings: SiteSettings): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase non configuré.");
  await setDoc(doc(db, "settings", "global"), {
    ...settings,
    updatedAt: new Date().toISOString(),
  });
}

export async function saveCategory(category: Category): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase non configuré.");
  await setDoc(doc(db, "categories", category.id), category);
}

export async function removeCategory(id: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase non configuré.");
  await deleteDoc(doc(db, "categories", id));
}

export async function saveProduct(product: Product): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase non configuré.");
  await setDoc(doc(db, "products", product.id), product);
}

export async function removeProduct(id: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase non configuré.");
  await deleteDoc(doc(db, "products", id));
}

export async function savePack(pack: Pack): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase non configuré.");
  await setDoc(doc(db, "packs", pack.id), pack);
}

export async function removePack(id: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase non configuré.");
  await deleteDoc(doc(db, "packs", id));
}

export async function fetchAdminOrders(): Promise<Order[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(150))
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<Order, "id">),
  }));
}

export async function fetchAdminQuotes(): Promise<Quote[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(
    query(collection(db, "quotes"), orderBy("createdAt", "desc"), limit(150))
  );
  return snap.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<Quote, "id">),
  }));
}

export async function fetchUserProfile(uid: string): Promise<AdminUser | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return null;
  return { uid: snap.id, ...(snap.data() as Omit<AdminUser, "uid">) };
}

export async function fetchAllAdminUsers(): Promise<AdminUser[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  const snap = await getDocs(collection(db, "users"));
  return snap.docs.map((d) => ({
    uid: d.id,
    ...(d.data() as Omit<AdminUser, "uid">),
  }));
}

export async function upsertAdminUser(user: {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  isActive: boolean;
}): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase non configuré.");
  await setDoc(
    doc(db, "users", user.uid),
    {
      ...user,
      createdAt: new Date().toISOString(),
    },
    { merge: true }
  );
}

export async function toggleUserActive(uid: string, isActive: boolean): Promise<void> {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase non configuré.");
  await updateDoc(doc(db, "users", uid), { isActive });
}
