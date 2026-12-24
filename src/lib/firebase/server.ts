import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getAuth, type Auth } from "firebase-admin/auth";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_PACKS,
  DEFAULT_PRODUCTS,
  DEFAULT_SETTINGS,
} from "@/lib/data/seed-data";
import type { Category, Pack, Product, SiteSettings } from "@/types/pos";

let adminApp: App | null = null;
let adminDb: Firestore | null = null;
let adminAuth: Auth | null = null;

/** Supprime récursivement toutes les propriétés à valeur undefined (exigence stricte Firestore Admin SDK) */
export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function mergeSiteSettings(partial?: Partial<SiteSettings> | null): SiteSettings {
  if (!partial) return DEFAULT_SETTINGS;
  return {
    ...DEFAULT_SETTINGS,
    ...partial,
    colors: {
      ...DEFAULT_SETTINGS.colors,
      ...(partial.colors || {}),
    },
    discountRules: Array.isArray(partial.discountRules)
      ? partial.discountRules
      : DEFAULT_SETTINGS.discountRules,
    paymentConfig: {
      wavePhone: partial.paymentConfig?.wavePhone ?? DEFAULT_SETTINGS.paymentConfig!.wavePhone,
      wavePaymentUrl:
        partial.paymentConfig?.wavePaymentUrl ?? DEFAULT_SETTINGS.paymentConfig!.wavePaymentUrl,
      waveQrImageUrl:
        partial.paymentConfig?.waveQrImageUrl ?? DEFAULT_SETTINGS.paymentConfig!.waveQrImageUrl,
      orangeMoneyPhone:
        partial.paymentConfig?.orangeMoneyPhone ?? DEFAULT_SETTINGS.paymentConfig!.orangeMoneyPhone,
      orangeMoneyMerchantCode:
        partial.paymentConfig?.orangeMoneyMerchantCode ??
        DEFAULT_SETTINGS.paymentConfig!.orangeMoneyMerchantCode,
      orangeMoneyQrImageUrl:
        partial.paymentConfig?.orangeMoneyQrImageUrl ??
        DEFAULT_SETTINGS.paymentConfig!.orangeMoneyQrImageUrl,
      bankDetails:
        partial.paymentConfig?.bankDetails ?? DEFAULT_SETTINGS.paymentConfig!.bankDetails,
      cashNote: partial.paymentConfig?.cashNote ?? DEFAULT_SETTINGS.paymentConfig!.cashNote,
    },
    emailTemplates: {
      orderConfirmation: {
        ...DEFAULT_SETTINGS.emailTemplates.orderConfirmation,
        ...(partial.emailTemplates?.orderConfirmation || {}),
      },
      quoteRequest: {
        ...DEFAULT_SETTINGS.emailTemplates.quoteRequest,
        ...(partial.emailTemplates?.quoteRequest || {}),
      },
      statusUpdate: {
        ...DEFAULT_SETTINGS.emailTemplates.statusUpdate,
        ...(partial.emailTemplates?.statusUpdate || {}),
      },
    },
  };
}

function parseServiceAccount(): Record<string, string> | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw || raw.trim() === "") return null;
  try {
    let trimmed = raw.trim();
    if (
      (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'"))
    ) {
      trimmed = trimmed.slice(1, -1).trim();
    }
    const parsed = (
      trimmed.startsWith("{")
        ? JSON.parse(trimmed)
        : JSON.parse(Buffer.from(trimmed, "base64").toString("utf8"))
    ) as Record<string, string>;
    if (typeof parsed.private_key === "string") {
      parsed.private_key = parsed.private_key.replace(/\\n/g, "\n");
    }
    return parsed;
  } catch (err) {
    console.error("[firebase-admin] Impossible de parser FIREBASE_SERVICE_ACCOUNT_KEY:", err);
    return null;
  }
}

export function getAdminApp(): App | null {
  if (adminApp) return adminApp;
  const existing = getApps();
  if (existing.length > 0) {
    adminApp = existing[0];
    return adminApp;
  }
  const serviceAccount = parseServiceAccount();
  if (!serviceAccount) return null;
  try {
    adminApp = initializeApp({
      credential: cert(serviceAccount),
      projectId:
        serviceAccount.project_id || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    });
    return adminApp;
  } catch (err) {
    console.error("[firebase-admin] Erreur d'initialisation:", err);
    return null;
  }
}

export function getAdminDb(): Firestore | null {
  if (adminDb) return adminDb;
  const app = getAdminApp();
  if (!app) return null;
  adminDb = getFirestore(app);
  try {
    adminDb.settings({ ignoreUndefinedProperties: true });
  } catch {
    // Déjà initialisé sur une instance serverless chaude
  }
  return adminDb;
}

export function getAdminAuth(): Auth | null {
  if (adminAuth) return adminAuth;
  const app = getAdminApp();
  if (!app) return null;
  adminAuth = getAuth(app);
  return adminAuth;
}

export function isAdminSdkConfigured(): boolean {
  return Boolean(getAdminDb());
}

/** Convertit une valeur Firestore REST vers un objet JS simple */
function decodeRestValue(val: Record<string, unknown>): unknown {
  if ("stringValue" in val) return val.stringValue;
  if ("integerValue" in val) return Number(val.integerValue);
  if ("doubleValue" in val) return Number(val.doubleValue);
  if ("booleanValue" in val) return Boolean(val.booleanValue);
  if ("nullValue" in val) return null;
  if ("timestampValue" in val) return val.timestampValue;
  if ("arrayValue" in val) {
    const arr = (val.arrayValue as { values?: Record<string, unknown>[] }).values || [];
    return arr.map(decodeRestValue);
  }
  if ("mapValue" in val) {
    const fields =
      (val.mapValue as { fields?: Record<string, Record<string, unknown>> }).fields || {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeRestValue(v);
    }
    return out;
  }
  return null;
}

async function fetchPublicCollectionRest<T>(collectionName: string): Promise<T[] | null> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) return null;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionName}?pageSize=100`;
    const res = await fetch(url, { next: { revalidate: 30 } });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      documents?: { name: string; fields?: Record<string, Record<string, unknown>> }[];
    };
    if (!json.documents || json.documents.length === 0) return null;
    return json.documents.map((doc) => {
      const id = doc.name.split("/").pop() || "";
      const fields = doc.fields || {};
      const out: Record<string, unknown> = { id };
      for (const [k, v] of Object.entries(fields)) {
        out[k] = decodeRestValue(v);
      }
      return out as T;
    });
  } catch {
    return null;
  }
}

async function fetchPublicDocRest<T>(collectionName: string, docId: string): Promise<T | null> {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!projectId) return null;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/${collectionName}/${docId}`;
    const res = await fetch(url, { next: { revalidate: 30 } });
    if (!res.ok) return null;
    const doc = (await res.json()) as {
      fields?: Record<string, Record<string, unknown>>;
    };
    if (!doc.fields) return null;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(doc.fields)) {
      out[k] = decodeRestValue(v);
    }
    return out as T;
  } catch {
    return null;
  }
}

export async function getServerCatalogData(): Promise<{
  settings: SiteSettings;
  categories: Category[];
  products: Product[];
  packs: Pack[];
  source: "admin-sdk" | "firestore-rest" | "seed-fallback";
}> {
  const db = getAdminDb();

  if (db) {
    try {
      const [settingsSnap, catSnap, prodSnap, packSnap] = await Promise.all([
        db.collection("settings").doc("global").get(),
        db.collection("categories").orderBy("order", "asc").get(),
        db.collection("products").get(),
        db.collection("packs").get(),
      ]);

      const settings = settingsSnap.exists
        ? mergeSiteSettings(settingsSnap.data() as Partial<SiteSettings>)
        : DEFAULT_SETTINGS;
      const categories = !catSnap.empty
        ? catSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, "id">) }))
        : DEFAULT_CATEGORIES;
      const products = !prodSnap.empty
        ? prodSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, "id">) }))
        : DEFAULT_PRODUCTS;
      const packs = !packSnap.empty
        ? packSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Pack, "id">) }))
        : DEFAULT_PACKS;

      return { settings, categories, products, packs, source: "admin-sdk" };
    } catch (err) {
      console.error("[server] Fallback suite erreur Admin SDK:", err);
    }
  }

  // Fallback REST public pour lecture Firestore sans clé Admin locale
  try {
    const [restSettings, restCats, restProds, restPacks] = await Promise.all([
      fetchPublicDocRest<Partial<SiteSettings>>("settings", "global"),
      fetchPublicCollectionRest<Category>("categories"),
      fetchPublicCollectionRest<Product>("products"),
      fetchPublicCollectionRest<Pack>("packs"),
    ]);

    if (restSettings || restProds || restCats || restPacks) {
      return {
        settings: restSettings
          ? mergeSiteSettings(restSettings)
          : DEFAULT_SETTINGS,
        categories: restCats && restCats.length > 0 ? restCats : DEFAULT_CATEGORIES,
        products: restProds && restProds.length > 0 ? restProds : DEFAULT_PRODUCTS,
        packs: restPacks && restPacks.length > 0 ? restPacks : DEFAULT_PACKS,
        source: "firestore-rest",
      };
    }
  } catch {
    // Repli silencieux sur seed data
  }

  return {
    settings: DEFAULT_SETTINGS,
    categories: DEFAULT_CATEGORIES,
    products: DEFAULT_PRODUCTS,
    packs: DEFAULT_PACKS,
    source: "seed-fallback",
  };
}
