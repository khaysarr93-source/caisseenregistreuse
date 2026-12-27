"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_PACKS,
  DEFAULT_PRODUCTS,
  DEFAULT_SETTINGS,
} from "@/lib/data/seed-data";
import {
  loadCatalogCache,
  saveCatalogCache,
} from "@/lib/data/catalog-cache";
import type {
  CartItem,
  Category,
  Pack,
  Product,
  SiteSettings,
} from "@/types/pos";

const CART_STORAGE_KEY = "senservices_pos_cart_v1";
const THEME_STORAGE_KEY = "senservices_pos_theme_v1";

export type ThemeMode = "light" | "dark";

interface StoreContextValue {
  settings: SiteSettings;
  categories: Category[];
  products: Product[];
  packs: Pack[];
  loading: boolean;
  dataSource: "firestore" | "cache" | "seed";
  isOnline: boolean;
  refreshCatalog: () => Promise<void>;
  // Thème clair / nuit
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  // Panier & UX
  cart: CartItem[];
  cartCount: number;
  cartSubtotalXof: number;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  addToCart: (item: CartItem) => void;
  updateCartQty: (id: string, quantity: number) => void;
  removeFromCart: (id: string) => void;
  clearCart: () => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

function applyThemeColors(settings: SiteSettings, isDark: boolean) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("--color-primary", settings.colors.primary || "#0F2B5B");
  root.style.setProperty("--color-secondary", settings.colors.secondary || "#0077FF");
  // Normalise l'ancien orange par défaut #F97316 (contraste 2.8:1) vers #C2410C (WCAG AA 5.37:1)
  const rawAccent = settings.colors.accent || "#C2410C";
  const accessibleAccent =
    rawAccent.toLowerCase() === "#f97316" ? "#C2410C" : rawAccent;
  root.style.setProperty("--color-accent", accessibleAccent);
  if (isDark) {
    root.style.setProperty("--color-bg", "#0B1220");
    root.style.setProperty("--color-surface", "#111B2E");
    root.classList.add("dark");
    root.style.colorScheme = "dark";
  } else {
    root.style.setProperty("--color-bg", settings.colors.background || "#F4F6FA");
    root.style.setProperty("--color-surface", settings.colors.surface || "#FFFFFF");
    root.classList.remove("dark");
    root.style.colorScheme = "light";
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute(
      "content",
      isDark ? "#0B1220" : settings.colors.primary || "#0F2B5B"
    );
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [packs, setPacks] = useState<Pack[]>(DEFAULT_PACKS);
  const [loading, setLoading] = useState(true);
  const [dataSource, setDataSource] = useState<"firestore" | "cache" | "seed">("seed");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // ignore
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ThemeMode = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const latestBundleRef = useRef({
    categories: DEFAULT_CATEGORIES,
    products: DEFAULT_PRODUCTS,
    packs: DEFAULT_PACKS,
  });

  useEffect(() => {
    latestBundleRef.current = { categories, products, packs };
  }, [categories, products, packs]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const { fetchPublicCatalog } = await import("@/lib/data/store");
      const bundle = await fetchPublicCatalog();
      setSettings(bundle.settings);
      setCategories([...bundle.categories].sort((a, b) => a.order - b.order));
      setProducts(bundle.products);
      setPacks(bundle.packs);
      setDataSource(bundle.source);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Restauration du thème clair / nuit
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === "dark" || savedTheme === "light") {
        setThemeState(savedTheme);
      } else if (
        typeof window !== "undefined" &&
        window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
      ) {
        setThemeState("dark");
      }
    } catch {
      // ignore
    }

    // Hydratation immédiate depuis le cache local (rapide sur 4G)
    const cached = loadCatalogCache();
    if (cached) {
      setSettings(cached.settings);
      setCategories([...cached.categories].sort((a, b) => a.order - b.order));
      setProducts(cached.products);
      setPacks(cached.packs);
      setDataSource("cache");
    }

    // Restauration du panier
    try {
      const rawCart = localStorage.getItem(CART_STORAGE_KEY);
      if (rawCart) {
        const parsed = JSON.parse(rawCart) as CartItem[];
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch {
      // ignore
    }

    // Statut réseau
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Chargement différé de Firebase SDK (hors chemin critique LCP / TBT sur pages publiques)
    let cancelled = false;
    let unsubSettings: (() => void) | undefined;
    let idleTimer: ReturnType<typeof setTimeout> | undefined;
    let idleHandle: number | undefined;

    const startFirebaseSync = async () => {
      if (cancelled) return;
      void refreshCatalog();
      try {
        const [{ getFirebaseDb, initFirebaseAnalytics }, { doc, onSnapshot }] =
          await Promise.all([
            import("@/lib/firebase/client"),
            import("firebase/firestore"),
          ]);
        if (cancelled) return;
        void initFirebaseAnalytics();
        const db = getFirebaseDb();
        if (!db) return;
        unsubSettings = onSnapshot(
          doc(db, "settings", "global"),
          (snap) => {
            if (!snap.exists()) return;
            const remote = {
              ...DEFAULT_SETTINGS,
              ...(snap.data() as Partial<SiteSettings>),
            } as SiteSettings;
            setSettings(remote);
            setDataSource("firestore");
            saveCatalogCache({
              settings: remote,
              categories: latestBundleRef.current.categories,
              products: latestBundleRef.current.products,
              packs: latestBundleRef.current.packs,
            });
          },
          () => {
            // Repli silencieux sur cache / seed si hors-ligne
          }
        );
      } catch {
        // ignore
      }
    };

    const isAdminRoute =
      typeof window !== "undefined" &&
      window.location.pathname.startsWith("/admin");

    if (isAdminRoute) {
      void startFirebaseSync();
    } else if (
      typeof window !== "undefined" &&
      "requestIdleCallback" in window
    ) {
      idleHandle = (
        window as Window & {
          requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number;
        }
      ).requestIdleCallback(() => void startFirebaseSync(), { timeout: 2000 });
    } else {
      idleTimer = setTimeout(() => void startFirebaseSync(), 1500);
    }

    return () => {
      cancelled = true;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      if (idleTimer) clearTimeout(idleTimer);
      if (
        idleHandle !== undefined &&
        typeof window !== "undefined" &&
        "cancelIdleCallback" in window
      ) {
        (
          window as Window & { cancelIdleCallback: (id: number) => void }
        ).cancelIdleCallback(idleHandle);
      }
      if (unsubSettings) unsubSettings();
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [refreshCatalog]);

  useEffect(() => {
    applyThemeColors(settings, theme === "dark");
  }, [settings, theme]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  const addToCart = useCallback(
    (item: CartItem) => {
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.id === item.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = {
            ...copy[idx],
            quantity: copy[idx].quantity + item.quantity,
          };
          return copy;
        }
        return [...prev, item];
      });
      showToast(`Ajouté au panier : ${item.title}`);
    },
    [showToast]
  );

  const updateCartQty = useCallback((id: string, quantity: number) => {
    setCart((prev) => {
      if (quantity <= 0) return prev.filter((i) => i.id !== id);
      return prev.map((i) => (i.id === id ? { ...i, quantity } : i));
    });
  }, []);

  const removeFromCart = useCallback((id: string) => {
    setCart((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartCount = useMemo(
    () => cart.reduce((sum, i) => sum + i.quantity, 0),
    [cart]
  );

  const cartSubtotalXof = useMemo(
    () => cart.reduce((sum, i) => sum + i.unitPriceXof * i.quantity, 0),
    [cart]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      settings,
      categories,
      products,
      packs,
      loading,
      dataSource,
      isOnline,
      refreshCatalog,
      theme,
      setTheme,
      toggleTheme,
      cart,
      cartCount,
      cartSubtotalXof,
      cartDrawerOpen,
      setCartDrawerOpen,
      toastMessage,
      showToast,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
    }),
    [
      settings,
      categories,
      products,
      packs,
      loading,
      dataSource,
      isOnline,
      refreshCatalog,
      theme,
      setTheme,
      toggleTheme,
      cart,
      cartCount,
      cartSubtotalXof,
      cartDrawerOpen,
      toastMessage,
      showToast,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore doit être utilisé dans un StoreProvider.");
  return ctx;
}
