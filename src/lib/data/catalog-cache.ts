import {
  DEFAULT_CATEGORIES,
  DEFAULT_PACKS,
  DEFAULT_PRODUCTS,
  DEFAULT_SETTINGS,
} from "@/lib/data/seed-data";
import type { Category, Pack, Product, SiteSettings } from "@/types/pos";

const LOCAL_CACHE_KEY = "senservices_pos_catalog_v2";

export interface CatalogBundle {
  settings: SiteSettings;
  categories: Category[];
  products: Product[];
  packs: Pack[];
  source: "firestore" | "cache" | "seed";
}

function stripLargeDataUrls(
  bundle: Omit<CatalogBundle, "source">
): Omit<CatalogBundle, "source"> {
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
      localStorage.setItem(
        LOCAL_CACHE_KEY,
        JSON.stringify(stripLargeDataUrls(bundle))
      );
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
      categories: parsed.categories?.length
        ? parsed.categories
        : DEFAULT_CATEGORIES,
      products: parsed.products?.length ? parsed.products : DEFAULT_PRODUCTS,
      packs: parsed.packs?.length ? parsed.packs : DEFAULT_PACKS,
    };
  } catch {
    return null;
  }
}
